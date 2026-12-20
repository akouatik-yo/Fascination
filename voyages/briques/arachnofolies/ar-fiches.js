// Arachnofolies — l'atlas : fiches d'espèce et fiches de notions (format de l'atlas d'Abysses : liste filtrable, recherche,
// fiche avec planche, groupe, nom latin, étiquette de preuve, note, références, bouton « Voir sa toile »).
// Les planches sont dessinées à l'encre par le code (canevas 2D, sur fond de papier) ; un agent suivant peut les remplacer par des
// vignettes rendues par le moteur : FICHES.vignette = (id) => (canvas | url | null).
// Une fiche par étape du chantier : FICHES.etape(i) (i = 0..7, l'ordre des STAGES du moteur).
// Références complètes : NOTES-I.md (clé entre crochets dans le champ refs).
// Dépend de : ar-interface.js (ARI.panneau, ARI.ouvrirScene, ARI.araigneesVisibles) — lu à l'appel, pas au chargement.
'use strict';

const FICHES = (() => {

// ─────────────── Étiquettes de preuve ───────────────
const PREUVE = {
 doc: { nom: 'documenté', texte: 'Ce que dit cette fiche s’appuie sur des observations et des études publiées.' },
 int: { nom: 'interprété', texte: 'Le phénomène est réel, mais la scène le met en images librement (durées, échelle, couleurs).' },
 ima: { nom: 'imaginaire', texte: 'Cette araignée et sa toile sont inventées pour le songe.' },
};

// ─────────────── Fiches d'espèce ───────────────
// scene : identifiant de scène (ESPECES de l'agent E, nappes et terriers de l'agent N) ; null = fiche seule.
const ESP = [
 { id: 'epeire', scene: 'epeire', nom: 'Épeire diadème', latin: 'Araneus diadematus', famille: 'Araneidae', groupe: 'Orbes', chez: true, preuve: 'doc', planche: 'orbe',
   taille: 'Femelle jusqu’à 2 cm (corps), mâle environ moitié moins.',
   ou: 'Jardins, haies, lisières. Adultes d’août à octobre ; toiles perlées les matins de septembre.',
   texte: 'Regarde la croix blanche sur son dos : ce sont des taches de guanine, un déchet stocké sous la peau. Sa toile verticale peut dépasser 40 cm. Une trentaine de rayons, un moyeu placé haut, et une spirale collante qui fait des allers-retours en bas, car la moitié basse est plus grande : elle descend plus vite qu’elle ne monte. Elle refait souvent sa toile chaque jour, en une heure environ, et mange l’ancienne. Elle attend tête en bas au centre, ou, de jour ou par mauvais temps, cachée au bord, une patte sur un fil-signal.',
   plus: 'En 1973, deux épeires diadèmes, Arabella et Anita, ont tissé à bord de la station Skylab. Les premières toiles, en apesanteur, étaient de travers ; avec les jours, elles se sont améliorées. Depuis les années 1940, sa toile sert aussi de témoin : on mesure comment elle change quand l’araignée est malade ou droguée.',
   refs: ['foelix', 'zschokke93', 'witt77', 'eberhard20'] },
 { id: 'argiope', scene: 'argiope', nom: 'Argiope frelon', latin: 'Argiope bruennichi', famille: 'Araneidae', groupe: 'Orbes', chez: true, preuve: 'doc', planche: 'orbe-zigzag',
   taille: 'Femelle 1,5 à 2,5 cm, rayée jaune, noir et blanc ; mâle 4 à 6 mm, brun pâle.',
   ou: 'Prairies hautes, friches, bords de chemins ensoleillés, de juillet à septembre.',
   texte: 'Sa toile est tendue bas, dans les hautes herbes. Au-dessus et au-dessous du moyeu, une bande blanche en zigzag : le stabilimentum. Elle attend au centre, tête en bas, les pattes réunies par paires, comme un X. Ses proies préférées sont les criquets et les sauterelles. Quand l’une saute dans la toile, elle la fait tourner et l’emmaillote dans un large ruban de soie tiré par ses pattes arrière, avant de la mordre. À l’automne, elle pend dans l’herbe un cocon brun en forme d’urne.',
   plus: 'Venue du sud, elle a gagné le nord de l’Europe au XXᵉ siècle, jusqu’en Grande-Bretagne et en Scandinavie : les étés plus chauds l’aident. Le mâle, minuscule, laisse souvent un bout de son organe d’accouplement dans la femelle : cela empêche un autre mâle de passer après lui.',
   refs: ['herberstein00', 'bruce05', 'nessler07', 'foelix'] },
 { id: 'zygielle', scene: 'zygielle', nom: 'Zygielle des fenêtres', latin: 'Zygiella x-notata', famille: 'Araneidae', groupe: 'Orbes', chez: true, preuve: 'doc', planche: 'orbe-secteur',
   taille: 'Femelle 6 à 7 mm ; abdomen gris argenté marqué d’une feuille sombre.',
   ou: 'Coins de fenêtres, volets, clôtures, presque toute l’année. Surtout le soir.',
   texte: 'Cherche un coin de fenêtre : tu y trouveras peut-être une toile ronde avec une part manquante, en haut. Dans ce secteur libre, la spirale collante fait demi-tour au lieu de boucler. Un seul fil le traverse, du moyeu jusqu’à une fente : c’est le fil-signal. La zygielle attend là, cachée, une patte posée dessus. Sans rien voir, elle sait si c’est une mouche qui se débat, une feuille qui tombe ou le vent : chacun fait vibrer le fil à sa façon.',
   plus: 'Des chercheurs ont mesuré ce fil au vibromètre laser : il transmet les vibrations de la toile presque sans les déformer, et sa tension, réglée par l’araignée, change ce qu’elle « entend ». Elle refait sa toile au crépuscule ou à l’aube, souvent tous les jours.',
   refs: ['mortimer15', 'barth02', 'eberhard20'] },
 { id: 'uloboride', scene: 'uloboride', nom: 'Uloboride à pattes plumeuses', latin: 'Uloborus plumipes', famille: 'Uloboridae', groupe: 'Orbes', chez: true, preuve: 'doc', planche: 'orbe-horizontal',
   taille: '4 à 6 mm ; touffes de poils sur les pattes avant.',
   ou: 'Serres chauffées et jardineries d’Europe, toute l’année. Introduite avec les plantes.',
   texte: 'Son nom veut dire « pieds à plumes » : regarde les touffes de ses pattes avant. Sa toile est horizontale, comme une table, et elle n’a pas de glu. Son fil collant est une laine : des milliers de nanofibres sortent d’une plaque, le cribellum, et elle les peigne avec une rangée de soies de ses pattes arrière. Les pattes des insectes s’y empêtrent comme dans du velours. Autre surprise : sa famille n’a pas de venin. Elle emmaillote sa proie très serré, puis la digère.',
   plus: 'Au repos sous le moyeu, corps et pattes avant alignés, elle ressemble à un bout de brindille. Une cousine sauvage, Uloborus walckenaerius, vit dans les landes ; c’est sur sa soie qu’on a mis en évidence, en laboratoire, comment un fil mouillé rassemble l’eau en gouttes vers des nœuds.',
   refs: ['opell98', 'zheng10', 'foelix'] },
 { id: 'hyptiote', scene: 'hyptiote', nom: 'Hyptiote paradoxale', latin: 'Hyptiotes paradoxus', famille: 'Uloboridae', groupe: 'Orbes', chez: true, preuve: 'doc', planche: 'triangle',
   taille: '3 à 5 mm, brune et ramassée.',
   ou: 'Rameaux d’épicéas, de pins et d’ifs. On la prend pour un bourgeon.',
   texte: 'Sa toile est une part de gâteau : quatre rayons qui se rejoignent sur un seul fil, traversés par une quinzaine de fils laineux. Elle se tient sur ce fil, entre la toile et le rameau, et le tire pour tendre la toile, en gardant une boucle de fil en réserve. Quand un insecte touche, elle lâche tout : la toile se détend d’un coup et l’enveloppe. Puis elle retend, et recommence. Comme l’uloboride, elle n’a pas de venin : elle emmaillote.',
   plus: 'En 2019, des chercheurs ont filmé une cousine américaine, Hyptiotes cavatus : la toile tendue stocke l’énergie comme un ressort, et l’araignée elle-même est catapultée avec une accélération de plus de 700 m/s². C’est l’un des rares animaux qui se servent d’un outil construit pour amplifier leur force.',
   refs: ['han19', 'opell98', 'eberhard20'] },
 { id: 'linyphie', scene: 'linyphie', nom: 'Linyphie triangulaire', latin: 'Linyphia triangularis', famille: 'Linyphiidae', groupe: 'Nappes', chez: true, preuve: 'doc', planche: 'nappe',
   taille: '5 à 6 mm ; une marque sombre en fourche sur le céphalothorax, des chevrons sur l’abdomen.',
   ou: 'Haies, landes, lisières, d’août à octobre. Les matins de brume, des centaines de nappes perlées.',
   texte: 'Ce n’est pas une toile ronde, mais une nappe horizontale, un peu bombée, tendue dans un buisson. Au-dessus, un fouillis de fils fins arrête les insectes en vol : ils tombent sur la nappe. La linyphie attend dessous, tête en bas. Elle mord à travers la soie, tire sa proie, puis reprise le trou. La nappe n’est pas collante ; elle sert de plancher et de piège. Un matin de brume d’automne, chaque buisson en porte des dizaines, toutes perlées.',
   plus: 'Sa famille, les linyphiides, compte plus de 4 000 espèces, souvent minuscules : ce sont les araignées les plus nombreuses des champs et des prairies d’Europe, et les grandes voyageuses en ballon.',
   refs: ['foelix', 'eberhard20', 'wsc'] },
 { id: 'agelene', scene: 'agelene', nom: 'Agélène à labyrinthe', latin: 'Agelena labyrinthica', famille: 'Agelenidae', groupe: 'Nappes', chez: true, preuve: 'doc', planche: 'entonnoir',
   taille: 'Femelle 8 à 14 mm ; bandes brun-gris, deux longues filières à l’arrière.',
   ou: 'Fourrés bas, bruyères, hautes herbes ensoleillées, en juillet et août.',
   texte: 'Une nappe de soie serrée, non collante, qui se resserre en entonnoir et s’enfonce dans la végétation. Au fond, un tube ouvert à l’arrière : une sortie de secours. Au-dessus, des fils tendus entre les brindilles font trébucher les insectes, qui tombent sur la nappe. L’agélène attend à l’entrée du tube, les pattes avant posées sur la soie. Au moindre frémissement, elle jaillit, mord, et rentre à reculons avec sa proie. Sa force, c’est la vitesse.',
   plus: 'Son nom viendrait de sa toile : une nappe aux fils entremêlés qui plonge en tunnel dans la végétation, un petit labyrinthe de soie. À la fin de l’été, la femelle pond dans un cocon de soie et reste près de lui.',
   refs: ['foelix', 'bellmann', 'eberhard20'] },
 { id: 'theridion', scene: 'theridion', nom: 'Théridion des maisons', latin: 'Parasteatoda tepidariorum', famille: 'Theridiidae', groupe: 'Nappes', chez: true, preuve: 'doc', planche: 'fouillis',
   taille: 'Femelle 5 à 7 mm, abdomen globuleux brun marbré.',
   ou: 'Granges, caves, garages, angles de murs, partout dans le monde, toute l’année.',
   texte: 'Sa toile a l’air d’un désordre dans un coin de grange. Pourtant, regarde vers le sol : des fils verticaux descendent, tendus, avec des gouttes de glu près du bas. Quand une fourmi ou un cloporte en touche un, le fil se décroche du sol et se raccourcit comme un ressort : la proie est soulevée en l’air. L’araignée descend, lui lance de la soie gluante avec un peigne de soies de ses pattes arrière, et la hisse dans le fouillis.',
   plus: 'Les théridiides s’appellent aussi « araignées à pattes en peigne ». Celle-ci est devenue un animal de laboratoire : son génome aide à comprendre comment se forment les pattes et le corps. Chez ces araignées (on l’a étudié en détail chez la veuve noire, une cousine), les fils-pièges tiennent au sol par des disques d’attache plus fragiles que les autres, faits pour lâcher.',
   refs: ['sahni12', 'foelix', 'eberhard20'] },
 { id: 'atype', scene: 'atype', nom: 'Atype, la mygale à chaussette', latin: 'Atypus affinis', famille: 'Atypidae', groupe: 'Terriers', chez: true, preuve: 'doc', planche: 'chaussette',
   taille: 'Femelle 10 à 15 mm, noire et luisante, grosses chélicères.',
   ou: 'Talus ensoleillés, landes et pelouses sèches. Elle reste invisible ; seuls les mâles errent, en automne.',
   texte: 'Oui, il y a des mygales en France, et celle-ci tient dans ta main. Elle vit dans un tube de soie enfoncé dans la terre, qui se prolonge dehors par une « chaussette » couchée sur le sol et couverte de terre. Quand un insecte marche dessus, elle le mord à travers la soie avec ses longs crochets, ouvre une fente, tire la proie à l’intérieur et recoud le trou. Elle ne sort presque jamais.',
   plus: 'Ses crochets frappent de haut en bas, parallèles, comme chez toutes les mygales (les autres araignées les referment en pince). Une femelle peut vivre huit ans ou plus dans le même tube, qu’elle rallonge et répare au fil des années.',
   refs: ['foelix', 'bellmann', 'wsc'] },
 { id: 'argyronete', scene: 'argyronete', nom: 'Argyronète, l’araignée d’eau', latin: 'Argyroneta aquatica', famille: 'Dictynidae', groupe: 'Terriers', chez: true, preuve: 'doc', planche: 'cloche',
   taille: '8 à 15 mm ; le mâle est plus grand que la femelle, chose rare chez les araignées.',
   ou: 'Mares et étangs clairs, riches en plantes, d’Europe et d’Asie. En déclin.',
   texte: 'C’est la seule araignée qui vit sous l’eau toute sa vie. Entre les plantes de la mare, elle tisse une cloche de soie, puis la remplit d’air : elle remonte à la surface, emporte une bulle accrochée aux poils de son abdomen et de ses pattes, et la lâche sous la cloche. Son abdomen brille alors comme de l’argent. Elle y mange, y mue, y pond. Elle chasse autour, puis rentre au sec.',
   plus: 'La cloche marche comme une branchie : l’oxygène de l’eau y entre tout seul, le gaz carbonique en sort. Au repos, selon un calcul, elle pourrait rester plus d’une journée sans remonter ; en chassant, elle remonte plus souvent. Sa morsure est douloureuse : manipule-la avec respect.',
   refs: ['seymour11', 'schutz03', 'foelix'] },
 { id: 'bolas', scene: 'bolas', nom: 'Araignée à bolas', latin: 'Mastophora', famille: 'Araneidae', groupe: 'Chasseuses de nuit', chez: false, preuve: 'doc', planche: 'bolas',
   taille: 'Femelle d’environ un centimètre ; mâle minuscule, 1 à 2 mm.',
   ou: 'Amériques, des États-Unis à l’Argentine. Des cousines d’autres genres lancent aussi des bolas en Afrique et en Australie ; aucune en Europe.',
   texte: 'Le jour, immobile sur une feuille, elle ressemble à une fiente d’oiseau. La nuit, pas de toile : elle tend un seul fil horizontal et laisse pendre d’une patte un fil court terminé par une goutte très gluante. Elle répand une odeur qui imite celle des femelles de certains papillons de nuit. Un mâle arrive, croyant trouver une partenaire ; elle sent ses battements d’ailes, fait tournoyer la goutte… et le colle.',
   plus: 'Une espèce, Mastophora hutchinsoni, change de parfum au cours de la nuit : un mélange tôt le soir pour une espèce de papillon, un autre plus tard pour une seconde qui vole après minuit. Sans prise au bout d’une demi-heure environ, elle mange sa goutte et en fabrique une neuve.',
   refs: ['eberhard77', 'haynes02', 'eberhard20'] },
 { id: 'deinopis', scene: 'deinopis', nom: 'Araignée lanceuse de filet', latin: 'Deinopis', famille: 'Deinopidae', groupe: 'Chasseuses de nuit', chez: false, preuve: 'doc', planche: 'filet',
   taille: 'Corps jusqu’à 2,5 cm, long comme une brindille, pattes très fines.',
   ou: 'Régions chaudes : Amériques, Afrique, Asie, Australie.',
   texte: 'On l’appelle aussi « araignée à face d’ogre » à cause de deux yeux énormes, plus d’un millimètre chacun. La nuit, tête en bas, elle tient entre ses quatre pattes avant un petit filet rectangulaire de soie laineuse. Si un insecte passe au sol sous elle, elle plonge et l’enveloppe en étirant le filet. S’il vole derrière elle, elle frappe en arrière sans le voir : elle l’entend.',
   plus: 'Ses grands yeux rassemblent la lumière mieux que ceux d’un chat : la nuit, elle y voit encore. Chaque soir, elle refabrique la membrane sensible de ses yeux, et la détruit à l’aube. En 2020, on a montré qu’elle perçoit les sons de l’air avec des récepteurs de ses pattes.',
   refs: ['blest77', 'stafstrom20', 'opell98'] },
 { id: 'nephile', scene: null, nom: 'Néphile dorée', latin: 'Trichonephila clavipes', famille: 'Araneidae', groupe: 'Orbes', chez: false, preuve: 'doc', planche: 'orbe-dore',
   taille: 'Femelle 2,5 à 4 cm (corps) ; mâle environ 6 mm.',
   ou: 'Forêts et jardins des Amériques chaudes, du sud des États-Unis à l’Argentine.',
   texte: 'Au soleil, sa toile brille comme de l’or : la soie contient des pigments jaunes. L’orbe peut dépasser un mètre, avec un moyeu tout en haut ; des toiles de barrière en désordre la protègent sur les côtés. Contrairement à l’épeire, elle garde la même toile des jours, voire des semaines, et la répare par morceaux. De petites araignées voleuses s’installent souvent au bord pour lui chiper ses restes.',
   plus: 'À Madagascar, une néphile cousine a servi à tisser une cape d’or exposée à Londres en 2012 : plus d’un million d’araignées ont été capturées, « traites » de leur fil, puis relâchées. Le jaune de la soie pourrait attirer les abeilles, et se fondre dans le feuillage à l’ombre.',
   refs: ['craig96', 'peers12', 'foelix'] },
 { id: 'darwin', scene: null, nom: 'Araignée-écorce de Darwin', latin: 'Caerostris darwini', famille: 'Araneidae', groupe: 'Orbes', chez: false, preuve: 'doc', planche: 'riviere',
   taille: 'Femelle environ 2 cm ; mâle bien plus petit.',
   ou: 'Forêts de Madagascar, au-dessus des rivières. Décrite en 2010 et nommée en hommage à Darwin.',
   texte: 'Elle tend sa toile au-dessus d’une rivière. Le fil de pont, lancé au vent d’une rive à l’autre, peut dépasser 25 mètres. L’orbe, suspendu au milieu, couvre parfois plus de deux mètres carrés : parmi les plus grandes toiles rondes connues. Les insectes qui volent au ras de l’eau, éphémères et libellules, s’y prennent. Pour tenir, il fallait une soie hors du commun.',
   plus: 'En 2010, sa soie de pont était la matière biologique la plus tenace jamais mesurée : elle absorbe en moyenne deux fois plus d’énergie avant de casser que celle des autres araignées, et sept à dix fois plus que le Kevlar.',
   refs: ['agnarsson10', 'kuntner10'] },
 { id: 'erigone', scene: null, nom: 'Érigone, l’aéronaute', latin: 'Erigone atra', famille: 'Linyphiidae', groupe: 'Nappes', chez: true, preuve: 'doc', planche: 'ballon',
   taille: '2 à 3 mm, noire et luisante.',
   ou: 'Champs, prairies et jardins. Envols surtout par matins calmes de printemps et d’automne.',
   texte: 'Minuscule araignée des champs, elle chasse les pucerons dans de petites nappes posées au sol. Mais son talent, c’est le voyage. Par temps calme, elle grimpe au sommet d’une herbe, se dresse sur la pointe des pattes, lève l’abdomen et laisse filer plusieurs fils. Ils se déploient en éventail… et l’emportent. C’est l’une des voyageuses les plus fréquentes des fils de la Vierge.',
   plus: 'En 2018, des chercheurs ont montré qu’en laboratoire, des érigones se dressent sur la pointe des pattes et décollent sous l’effet d’un champ électrique seul, sans le moindre courant d’air : leurs poils sensibles le détectent. Ouvre la fiche « Le vol en ballon » pour la suite du voyage.',
   refs: ['morley18', 'foelix'] },
 { id: 'songe', scene: 'songe', nom: 'Iris, l’ourdisseuse d’infinis', latin: 'Araignée de songe', famille: 'Le songe', groupe: 'Le songe', chez: false, preuve: 'ima', planche: 'songe',
   taille: 'Aucune : elle n’existe que dans le rêve.',
   ou: 'Au fond de la nuit, quand la toile se met à rêver.',
   texte: 'Iris n’existe pas. Son corps opalin porte un petit jardin nocturne, et ses toiles n’obéissent à aucune espèce. Le songe te promène en six tableaux, de l’éclosion du velours au ciel qui tient dans sa patte, et Iris y tisse quatre architectures impossibles : la rosace d’or, le vortex de Fibonacci, la toile hyperbolique, la cathédrale stellaire.',
   plus: 'Tout n’y est pas faux : la rosace porte un stabilimentum, comme celui de l’argiope ; le vortex suit la spirale des graines du tournesol ; et les festons de la toile hyperbolique rappellent les chaînettes que dessine la rosée sous son poids.',
   refs: [] },
];

// ─────────────── Fiches de notions ───────────────
const NOT = [
 { id: 'soies', nom: 'Les sept soies et leurs glandes', groupe: 'La soie', preuve: 'doc', planche: 'glandes', voir: 'epeire',
   texte: 'Une épeire a sept sortes de glandes à soie, chacune pour un usage. Les ampullacées majeures font le fil de sécurité, le cadre et les rayons : raides et solides. Les ampullacées mineures, la spirale provisoire. Les flagelliformes, l’axe élastique de la spirale de capture, que les glandes agrégées enrobent de glu. Les piriformes collent les fils entre eux et au support. Les aciniformes servent à emmailloter (et au stabilimentum). Les tubuliformes ne servent qu’à la femelle, pour l’enveloppe du cocon.',
   plus: 'La soie est un liquide dans la glande, une sorte de cristal liquide de protéines. Elle devient fil en passant dans un canal fin, étirée par les pattes ou le poids de l’araignée, au bout de six filières. Elle n’est pas « crachée » : elle est tirée.',
   refs: ['foelix', 'vollrath01', 'gosline99'] },
 { id: 'orbe', nom: 'Comment naît une toile ronde', groupe: 'Les toiles', preuve: 'doc', planche: 'etapes', voir: 'epeire',
   texte: 'D’abord un fil lâché au vent, qui s’accroche plus loin : le pont. L’araignée le renforce, puis descend en rappel depuis son milieu : un Y. Puis le cadre, et les rayons, un à un, en allers-retours vers le centre. Au moyeu, quelques tours serrés. Ensuite une spirale provisoire, large, vers l’extérieur : un échafaudage. Enfin, la spirale collante, de l’extérieur vers l’intérieur, pendant qu’elle mange l’échafaudage. En une heure environ, c’est fini.',
   plus: 'L’araignée ne voit presque rien de ce qu’elle fait : elle mesure avec ses pattes. Ses pattes arrière touchent le tour précédent pour régler l’écart ; dans la moitié basse, plus grande, la spirale fait demi-tour pour combler (les « retours pendulaires »). Touche le nom d’une étape dans le chantier pour ouvrir sa fiche.',
   refs: ['zschokke93', 'eberhard20', 'foelix'] },
 { id: 'rosee', nom: 'La spirale collante et la rosée', groupe: 'La soie', preuve: 'doc', planche: 'perles', voir: 'epeire',
   texte: 'La glu de la spirale contient des sels qui attirent l’eau de l’air. Juste après la pose, c’est un manchon de liquide tout le long du fil. Mais un cylindre de liquide est instable : il se rompt de lui-même en perles régulières, grosses et petites en alternance. Le même phénomène sépare en gouttes le filet d’eau d’un robinet. Au petit matin, la rosée vient grossir ces perles : la spirale se change en colliers, et les rayons secs portent des gouttes plus rares et plus irrégulières.',
   plus: 'Dans chaque perle, le fil de capture, trop long, s’enroule sur lui-même comme sur un treuil. Quand un insecte tire, le fil se déroule ; quand il lâche, la goutte le rembobine : la spirale reste tendue. Chez une uloboride, sans glu, on a vu en laboratoire l’eau glisser le long du fil laineux vers des nœuds où elle se rassemble.',
   refs: ['edmonds92', 'vollrath89', 'elettro16', 'zheng10'] },
 { id: 'vibrations', nom: 'Écouter avec les pattes', groupe: 'Les sens', preuve: 'doc', planche: 'vibrations', voir: 'zygielle',
   texte: 'Une araignée d’orbe voit mal. Sa toile lui sert d’oreille. Sur ses pattes, de minuscules fentes dans la cuticule, groupées en organes lyriformes, se déforment au moindre frémissement. Les vibrations voyagent le long des rayons jusqu’au moyeu, où elle pose ses huit pattes comme huit capteurs. En comparant ce que chacune reçoit, elle sait d’où vient l’appel et ce que c’est : proie qui se débat, brindille, vent, ou mâle qui pince un fil pour s’annoncer.',
   plus: 'Dans la soie de rayon, une onde de traction file à environ 3 kilomètres par seconde ; une onde de flexion, bien plus lente, dépend de la tension : en tendant plus ou moins les rayons, l’araignée règle ce qu’elle entend. Certains biologistes voient même la toile comme une partie de son esprit. Ouvre « Écouter » dans la scène pour sentir la toile par ses pattes.',
   refs: ['barth02', 'masters84', 'mortimer14', 'japyassu17'] },
 { id: 'resistance', nom: 'Plus solide que l’acier ?', groupe: 'La soie', preuve: 'doc', planche: 'tenacite', voir: null,
   texte: 'À section égale, le fil de sécurité de l’épeire résiste à peu près comme un bon acier. Mais il est six fois plus léger, et surtout bien plus tenace : avant de casser, il absorbe des dizaines de fois plus d’énergie que l’acier, trois fois plus que le Kevlar. Le fil de capture, lui, s’allonge de plus de deux fois sa longueur. C’est ce mariage, rayons raides et spirale élastique, qui arrête un insecte lancé sans le faire rebondir.',
   plus: 'Mouillé, le fil de sécurité peut se rétracter jusqu’à la moitié de sa longueur s’il est libre : c’est la supercontraction. Dans la toile, elle pourrait retendre les fils alourdis par la rosée. Record mesuré en 2010 : la soie de pont de l’araignée-écorce de Darwin, sept à dix fois plus tenace que le Kevlar.',
   refs: ['gosline99', 'agnarsson10', 'work77'] },
 { id: 'stabilimentum', nom: 'Le stabilimentum', groupe: 'Les toiles', preuve: 'doc', planche: 'orbe-zigzag', voir: 'argiope',
   texte: 'Certaines toiles portent un dessin de soie blanche épaisse : zigzag, croix, disque. On l’a appelé stabilimentum parce qu’on croyait qu’il stabilisait la toile. Ce n’est pas le cas. Alors à quoi sert-il ? Il pourrait avertir les oiseaux qu’il y a une toile, pour qu’ils ne la traversent pas. Il reflète l’ultraviolet, ce qui attirerait des insectes. Il pourrait cacher l’araignée, ou la faire paraître plus grande. Aucune explication ne marche pour toutes les espèces.',
   plus: 'Les jeunes argiopes font souvent un disque, les adultes un zigzag vertical. La même araignée en fait certains jours, pas d’autres. Une expérience célèbre suggère que des oiseaux évitent plus souvent les toiles décorées, mais d’autres études trouvent l’effet inverse selon l’espèce et le prédateur : le sujet reste ouvert.',
   refs: ['herberstein00', 'eisner83', 'blackledge99', 'bruce05'] },
 { id: 'cribellum', nom: 'Soie collante ou soie peignée', groupe: 'La soie', preuve: 'doc', planche: 'laine', voir: 'uloboride',
   texte: 'Il y a deux façons de rendre un fil piégeant. La glu, comme chez l’épeire. Ou la laine : certaines araignées ont une plaque percée de milliers de trous minuscules, le cribellum. Il en sort des fibres des milliers de fois plus fines qu’un cheveu, que l’araignée peigne avec une rangée de soies de sa patte arrière, le calamistrum. Le fil devient un duvet qui s’accroche aux poils et aux cires des insectes, sans une goutte de colle.',
   plus: 'La cire qui couvre la carapace des insectes est aspirée dans la laine et la renforce : la proie colle d’autant mieux. Ce fil coûte cher à produire et se fabrique lentement ; la glu, plus économique, est apparue plus tard chez les araignées d’orbe.',
   refs: ['bott17', 'opell98', 'foelix'] },
 { id: 'ballon', nom: 'Le vol en ballon et les fils de la Vierge', groupe: 'La vie', preuve: 'doc', planche: 'ballon', voir: null,
   texte: 'Un matin d’automne, les prés se couvrent de fils brillants qui flottent dans l’air : les fils de la Vierge. Ce sont les traces de milliers de petites araignées en voyage. Chacune monte au sommet d’une herbe, se dresse, lève l’abdomen et laisse filer quelques fils. Une brise, ou peut-être aussi le champ électrique de l’air, les soulève : elle décolle. Certaines atterrissent à quelques mètres, d’autres à des centaines de kilomètres.',
   plus: 'Darwin vit, à bord du Beagle, des centaines d’araignées se poser sur le navire, loin des côtes. Des avions en ont attrapé à plusieurs milliers de mètres d’altitude. Les jeunes de presque toutes les familles le font ; chez les linyphiides, même les adultes.',
   refs: ['morley18', 'darwin39', 'glick39'] },
 { id: 'mue', nom: 'La mue', groupe: 'La vie', preuve: 'doc', planche: 'mue', voir: null,
   texte: 'Une araignée porte son squelette à l’extérieur : une carapace qui ne grandit pas. Pour grandir, elle mue, de cinq à une dizaine de fois, bien davantage chez les grandes mygales. Quelques jours avant, elle cesse de manger. Puis elle se suspend à un fil, la carapace se fend sur les côtés, et elle extrait lentement ses pattes, comme on retire des gants serrés. Toute molle, elle se gonfle et s’étire avant que la nouvelle peau ne durcisse. Ce moment la rend très vulnérable.',
   plus: 'Une patte perdue peut repousser en quelques mues, d’abord plus petite. Chez le mâle, c’est à la dernière mue qu’apparaissent les bulbes au bout des pédipalpes, ses organes d’accouplement. La plupart des araignées ne muent plus une fois adultes ; certaines mygales femelles, si.',
   refs: ['foelix', 'barth02'] },
 { id: 'vue', nom: 'Huit yeux, et pourtant…', groupe: 'Les sens', preuve: 'doc', planche: 'yeux', voir: 'deinopis',
   texte: 'La plupart des araignées ont huit yeux simples, rangés en deux lignes ; certaines en ont six. Mais tous ne voient pas pareil. L’épeire, avec ses petits yeux, distingue surtout la lumière, l’ombre et le mouvement : elle vit par le toucher. Les araignées sauteuses, elles, voient net et en couleurs. Et Deinopis, la nocturne, a deux yeux géants qui captent le peu de lumière de la nuit.',
   plus: 'Les araignées sauteuses jugent les distances d’une façon unique : leur rétine a plusieurs couches, et elles comparent une image nette avec une image floue. Les yeux de Deinopis refabriquent chaque soir leur membrane sensible.',
   refs: ['land85', 'nagata12', 'blest77'] },
 { id: 'venin', nom: 'Le venin', groupe: 'La vie', preuve: 'doc', planche: 'cheliceres', voir: null,
   texte: 'Presque toutes les araignées ont du venin, injecté par les crochets de leurs chélicères. Il paralyse la proie, puis les sucs digestifs la liquéfient : l’araignée l’aspire, car elle ne mâche pas. Les uloborides font exception (avec de rares autres familles) : elles n’ont pas de glandes à venin. En France métropolitaine, aucune araignée n’est connue pour avoir causé la mort d’une personne en bonne santé, et la plupart sont trop petites pour percer ta peau. Quelques-unes mordent aussi fort qu’une piqûre de guêpe ; la malmignatte, rare, vit dans le Midi et en Corse, et sa morsure demande de consulter.',
   plus: 'Un venin d’araignée est un cocktail de centaines de molécules. On y cherche des médicaments : contre la douleur, ou pour protéger le cerveau après un accident vasculaire, comme une petite protéine tirée d’une mygale australienne. On y cherche aussi des insecticides qui épargneraient les abeilles.',
   refs: ['foelix', 'chassagnon17'] },
 { id: 'pluie', nom: 'Les toiles et la pluie', groupe: 'Les toiles', preuve: 'int', planche: 'pluie', voir: 'epeire',
   texte: 'Une goutte de pluie pèse bien plus lourd qu’un moucheron. La plupart des gouttes passent à travers les mailles ; quand l’une frappe, les rayons raides encaissent, la spirale élastique s’étire, et la toile se balance au lieu de casser. Les gouttes glissent vers les points bas et les croisements, se rejoignent, puis tombent. Après l’orage, beaucoup d’araignées reprisent leur toile, ou la mangent et en tissent une neuve. Par grosse pluie, elles attendent à l’abri, dans leur retraite.',
   plus: 'Trop d’eau dilue la glu, qui colle moins ; chaque espèce a une glu réglée pour l’humidité de son milieu. Mouillés, les fils de cadre se rétractent un peu, ce qui retend la toile alourdie. Dans la scène, les durées et l’ampleur de l’averse sont mises en images librement.',
   refs: ['amarpuri15', 'work77', 'eberhard20'] },
 { id: 'recyclage', nom: 'Elle mange sa toile', groupe: 'Les toiles', preuve: 'doc', planche: 'recyclage', voir: 'epeire',
   texte: 'Une toile abîmée par la nuit, la rosée et les insectes colle de moins en moins. Alors beaucoup d’araignées d’orbe la roulent en boule et la mangent, avant d’en tisser une neuve. Rien n’est perdu : on a montré, en marquant la soie, que ses protéines se retrouvent dans le nouveau fil en moins d’une heure. Et avec la soie, elle avale ce qui s’y est collé : poussières, spores, grains de pollen.',
   plus: 'Les jeunes épeires mangent aussi le pollen collé sur leur toile, et survivent mieux ainsi. Une toile attire aussi les petits insectes chargés d’électricité statique : la toile se tend vers eux avant même le contact.',
   refs: ['peakall71', 'smith84', 'ortega13'] },
 { id: 'idees', nom: 'Idées reçues', groupe: 'La vie', preuve: 'doc', planche: 'idees', voir: null,
   texte: '« On avale des araignées en dormant » : rien ne permet de le croire. Aucune étude ne l’a montré, et une chambre où l’on respire et bouge n’a rien d’attirant pour elles. « Les araignées sont des insectes » : non, huit pattes et deux parties du corps, ce sont des arachnides, comme les scorpions. « Toutes tissent une toile » : non plus, mais toutes font de la soie. Beaucoup chassent à l’affût ou à la course, et s’en servent pour leur cocon ou leur fil de sécurité.',
   plus: 'Une araignée dans la maison mange mouches et moustiques. Pour la sortir, un verre et une feuille de papier suffisent.',
   refs: ['foelix'] },
];

// ─────────────── Fiches d'étape du chantier (ouvertes d'un toucher sur le nom de l'étape) ───────────────
const ETAPES = [
 { nom: 'Le premier pont', texte: 'Tout commence par un fil lâché dans la brise. Il flotte jusqu’à ce qu’il s’accroche plus loin, à une tige. L’araignée sent qu’il tient, le tend, puis le traverse en posant un second fil plus solide : c’est le pont, la poutre maîtresse de la toile.' },
 { nom: 'Le Y et le proto-moyeu', texte: 'Du milieu du pont, elle descend en rappel jusqu’à un appui plus bas. Le fil lâche devient un Y : trois branches qui se rejoignent en un point. Ce point sera le futur centre de la toile, le moyeu.' },
 { nom: 'Les appuis et le cadre', texte: 'Elle ajoute des fils d’amarre vers les tiges voisines et ferme un polygone autour du moyeu : le cadre. Il porte toute la tension des rayons ; ses côtés se creusent un peu quand les rayons tirent.' },
 { nom: 'Les rayons', texte: 'Un à un, elle tend les rayons, du moyeu jusqu’au cadre, en allers-retours. Elle les écarte en mesurant avec ses pattes. Là où l’écart devient grand, près du cadre, un rayon secondaire naît sur un autre, en Y. Une épeire en pose une trentaine.' },
 { nom: 'Le moyeu', texte: 'Au centre, quelques tours serrés de fil sec lient les rayons entre eux. Autour, elle laisse un anneau vide, la zone libre : elle pourra passer d’une face de la toile à l’autre sans toucher la glu.' },
 { nom: 'La spirale auxiliaire', texte: 'Vers l’extérieur, une spirale large et sèche, en quelques tours : c’est l’échafaudage. Elle tient les rayons écartés et sert de passerelle pendant la pose du fil collant.' },
 { nom: 'La spirale de capture', texte: 'Cette fois, de l’extérieur vers l’intérieur, elle pose le fil élastique enduit de glu, tour après tour, en réglant l’écart avec ses pattes. En bas, plus large, elle fait demi-tour pour combler. Au passage, elle mange l’échafaudage : il en reste parfois de petites boucles frisées aux rayons.' },
 { nom: 'La finition et l’affût', texte: 'Elle reprend le moyeu, parfois en mange le centre, puis s’installe tête en bas, les pattes sur les rayons, ou rejoint sa retraite au bord, une patte sur le fil-signal. La toile est prête. Elle n’a pas duré plus d’une heure.' },
];

// ─────────────── Références (forme courte ; complètes dans NOTES-I.md) ───────────────
const REFS = {
 foelix: 'Foelix R. F. (2011). Biology of Spiders, 3ᵉ éd. Oxford University Press.',
 eberhard20: 'Eberhard W. G. (2020). Spider Webs: Behavior, Function, and Evolution. University of Chicago Press.',
 barth02: 'Barth F. G. (2002). A Spider’s World: Senses and Behavior. Springer.',
 zschokke93: 'Zschokke S. (1993). The influence of the auxiliary spiral on the capture spiral in Araneus diadematus. Bull. Br. Arachnol. Soc. 9 : 169-173.',
 witt77: 'Witt P. N. et al. (1977). Spider web-building in outer space: evaluation of records from the Skylab spider experiment. J. Arachnol. 4 : 115-124.',
 herberstein00: 'Herberstein M. E. et al. (2000). The functional significance of silk decorations of orb-web spiders. Biol. Rev. 75 : 649-669.',
 bruce05: 'Bruce M. J., Heiling A. M., Herberstein M. E. (2005). Spider signals: are web decorations visible to birds and bees? Biol. Lett. 1 : 299-302.',
 nessler07: 'Nessler S. H., Uhl G., Schneider J. M. (2007). Genital damage in the orb-web spider Argiope bruennichi increases paternity success. Behav. Ecol. 18 : 174-181.',
 mortimer15: 'Mortimer B. et al. (2015). Unpicking the signal thread of the sector web spider Zygiella x-notata. J. R. Soc. Interface 12 : 20150633.',
 mortimer14: 'Mortimer B. et al. (2014). The speed of sound in silk: linking material performance to biological function. Adv. Mater. 26 : 5179-5183.',
 masters84: 'Masters W. M. (1984). Vibrations in the orbwebs of Nuctenea sclopetaria (Araneidae). I. Transmission through the web. Behav. Ecol. Sociobiol. 15 : 207-215.',
 japyassu17: 'Japyassú H. F., Laland K. N. (2017). Extended spider cognition. Anim. Cogn. 20 : 375-395.',
 opell98: 'Opell B. D. (1998). Economics of spider orb-webs: the benefits of producing adhesive capture thread and of recycling silk. Funct. Ecol. 12 : 613-624.',
 zheng10: 'Zheng Y. et al. (2010). Directional water collection on wetted spider silk. Nature 463 : 640-643.',
 han19: 'Han S. I., Astley H. C., Maksuta D. D., Blackledge T. A. (2019). External power amplification drives prey capture in a spider web. PNAS 116 : 12060-12065.',
 sahni12: 'Sahni V. et al. (2012). Cobweb-weaving spiders produce different attachment discs for locomotion and prey capture. Nat. Commun. 3 : 1106.',
 seymour11: 'Seymour R. S., Hetz S. K. (2011). The diving bell and the spider: the physical gill of Argyroneta aquatica. J. Exp. Biol. 214 : 2175-2181.',
 schutz03: 'Schütz D., Taborsky M. (2003). Adaptations to an aquatic life may be responsible for the reversed sexual size dimorphism in the water spider. Evol. Ecol. Res. 5 : 105-117.',
 eberhard77: 'Eberhard W. G. (1977). Aggressive chemical mimicry by a bolas spider. Science 198 : 1173-1175.',
 haynes02: 'Haynes K. F. et al. (2002). Aggressive chemical mimicry of moth pheromones by a bolas spider. Chemoecology 12 : 99-105.',
 blest77: 'Blest A. D., Land M. F. (1977). The physiological optics of Dinopis subrufus: a fish-lens in a spider. Proc. R. Soc. B 196 : 197-222.',
 stafstrom20: 'Stafstrom J. A. et al. (2020). Ogre-faced, net-casting spiders use auditory cues to detect airborne prey. Curr. Biol. 30 : 5033-5039.',
 craig96: 'Craig C. L., Weber R. S., Bernard G. D. (1996). Evolution of predator-prey systems: spider foraging plasticity in response to the visual ecology of prey. Am. Nat. 147 : 205-229.',
 peers12: 'Peers S. (2012). Golden Spider Silk. V&A Publishing.',
 agnarsson10: 'Agnarsson I., Kuntner M., Blackledge T. A. (2010). Bioprospecting finds the toughest biological material: extraordinary silk from a giant riverine orb spider. PLoS ONE 5 : e11234.',
 kuntner10: 'Kuntner M., Agnarsson I. (2010). Web gigantism in Darwin’s bark spider, a new species from Madagascar. J. Arachnol. 38 : 346-356.',
 morley18: 'Morley E. L., Robert D. (2018). Electric fields elicit ballooning in spiders. Curr. Biol. 28 : 2324-2330.',
 vollrath01: 'Vollrath F., Knight D. P. (2001). Liquid crystalline spinning of spider silk. Nature 410 : 541-548.',
 gosline99: 'Gosline J. M. et al. (1999). The mechanical design of spider silks: from fibroin sequence to mechanical function. J. Exp. Biol. 202 : 3295-3303.',
 edmonds92: 'Edmonds D. T., Vollrath F. (1992). The contribution of atmospheric water vapour to the formation and efficiency of a spider’s capture web. Proc. R. Soc. B 248 : 145-148.',
 vollrath89: 'Vollrath F., Edmonds D. T. (1989). Modulation of the mechanical properties of spider silk by coating with water. Nature 340 : 305-307.',
 elettro16: 'Elettro H. et al. (2016). In-drop capillary spooling of spider capture thread inspires hybrid fibers with mixed solid-liquid mechanical properties. PNAS 113 : 6143-6147.',
 work77: 'Work R. W. (1977). Dimensions, birefringences, and force-elongation behavior of major and minor ampullate silk fibers from orb-web-spinning spiders. Text. Res. J. 47 : 650-662.',
 blackledge99: 'Blackledge T. A., Wenzel J. W. (1999). Do stabilimenta in orb webs attract prey or defend spiders? Behav. Ecol. 10 : 372-376.',
 eisner83: 'Eisner T., Nowicki S. (1983). Spider web protection through visual advertisement: role of the stabilimentum. Science 219 : 185-187.',
 bott17: 'Bott R. A. et al. (2017). Adhesion enhancement of cribellate capture threads by epicuticular waxes of the insect prey. Proc. R. Soc. B 284 : 20170363.',
 darwin39: 'Darwin C. (1839). Journal of Researches (Le voyage du Beagle) : les araignées tombées sur le navire au large du Río de la Plata, 1832.',
 glick39: 'Glick P. A. (1939). The distribution of insects, spiders and mites in the air. USDA Technical Bulletin 673.',
 land85: 'Land M. F. (1985). The morphology and optics of spider eyes. In Barth F. G. (éd.), Neurobiology of Arachnids. Springer.',
 nagata12: 'Nagata T. et al. (2012). Depth perception from image defocus in a jumping spider. Science 335 : 469-471.',
 chassagnon17: 'Chassagnon I. R. et al. (2017). Potent neuroprotection after stroke afforded by a double-knot spider-venom peptide that inhibits acid-sensing ion channel 1a. PNAS 114 : 3750-3755.',
 amarpuri15: 'Amarpuri G. et al. (2015). Spiders tune glue viscosity to maximize adhesion. ACS Nano 9 : 11472-11478.',
 peakall71: 'Peakall D. B. (1971). Conservation of web proteins in the spider, Araneus diadematus. J. Exp. Zool. 176 : 257-264.',
 smith84: 'Smith R. B., Mommsen T. P. (1984). Pollen feeding in an orb-weaving spider. Science 226 : 1330-1332.',
 ortega13: 'Ortega-Jimenez V. M., Dudley R. (2013). Spiderweb deformation induced by electrostatically charged insects. Sci. Rep. 3 : 2108.',
 bellmann: 'Bellmann H. Guide des araignées et des opilions d’Europe. Delachaux et Niestlé.',
 wsc: 'World Spider Catalog. Natural History Museum Bern (wsc.nmbe.ch).',
};

// ═══════════════ Planches à l'encre ═══════════════
// Chaque planche se dessine dans un canevas (w × h en px CSS) ; aléa déterministe par graine.
function alea(g) { let s = (g * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const ENCRE = 'rgba(52,38,24,', SEPIA = 'rgba(132,84,40,', LAVIS = 'rgba(96,128,140,';
function trait(c, a, l) { c.strokeStyle = ENCRE + a + ')'; c.lineWidth = l; }
function ligne(c, x0, y0, x1, y1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
function rond(c, x, y, r, plein) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); plein ? c.fill() : c.stroke(); }
function araigneeVisible() { try { return !(window.ARI_PRET && ARI.araigneesVisibles && !ARI.araigneesVisibles()); } catch (e) { return true; } }
// Petite araignée à l'encre (vue de dessus), orientée par ang (0 = tête vers le haut).
function bestiole(c, x, y, s, ang = 0, o = {}) {
 if (!araigneeVisible()) { c.fillStyle = 'rgba(255,214,140,.9)'; rond(c, x, y, Math.max(1.5, s * .18), true); return; }
 c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = ENCRE + '.92)'; trait(c, .9, Math.max(.7, s * .055));
 const lp = o.pattes || [1.25, 1.05, .8, 1.1], ab = o.abdo || [.26, .34];
 // quatre paires : deux vers l'avant, deux vers l'arrière, chacune coudée au genou
 const th = [-1.1, -.45, .3, .9];
 for (let i = 0; i < 4; i++) for (const sg of [-1, 1]) {
  const L = s * lp[i], ox = sg * s * .08, oy = -s * .16 + i * s * .05, cx = Math.cos(th[i]) * sg, cy = Math.sin(th[i]);
  c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + cx * L * .5, oy + cy * L * .5 - L * .22); c.lineTo(ox + cx * L * 1.05, oy + cy * L * 1.05 + L * .12); c.stroke();
 }
 c.beginPath(); c.ellipse(0, -s * .1, s * .15, s * .18, 0, 0, 6.2832); c.fill();
 c.beginPath(); c.ellipse(0, s * .12 + ab[1] * s, ab[0] * s, ab[1] * s, 0, 0, 6.2832); c.fill();
 c.restore();
}
// Orbe générique : rayons, moyeu décalé, spirale de capture avec retours pendulaires en bas, secteur libre, plan incliné.
function orbe(c, cx, cy, R, o = {}) {
 const rnd = alea(o.graine || 7), n = o.rayons || 30, tours = Math.max(8, Math.min(o.tours || 32, Math.round(R / 4.2))), hy = o.moyeuHaut ?? .22, ey = o.ecrase || 1;
 const pts = []; // bord (cadre) irrégulier
 for (let i = 0; i < n; i++) {
  const a = i / n * 6.2832 + (rnd() - .5) * .08, dirY = Math.sin(a);
  const r = R * (1 + (dirY > 0 ? hy : -hy * .6) * Math.abs(dirY)) * (.92 + rnd() * .12);
  pts.push([a, r]);
 }
 const X = (a, r) => cx + Math.cos(a) * r, Y = (a, r) => cy + Math.sin(a) * r * ey;
 const libre = o.secteur ? (a) => { let d = Math.atan2(Math.sin(a - o.secteur[0]), Math.cos(a - o.secteur[0])); return Math.abs(d) < o.secteur[1]; } : () => false;
 // cadre
 trait(c, .7, o.epais || 1); c.beginPath();
 for (let i = 0; i <= n; i++) { const [a, r] = pts[i % n]; i ? c.lineTo(X(a, r * 1.04), Y(a, r * 1.04)) : c.moveTo(X(a, r * 1.04), Y(a, r * 1.04)); } c.stroke();
 // rayons
 trait(c, .6, (o.epais || 1) * .7);
 for (const [a, r] of pts) ligne(c, cx, cy, X(a, r * 1.04), Y(a, r * 1.04));
 // spirale de capture (de l'extérieur vers l'intérieur), écart croissant vers l'extérieur
 c.strokeStyle = o.dore ? SEPIA + '.75)' : ENCRE + '.42)'; c.lineWidth = (o.epais || 1) * .5;
 const r0 = R * .16, k = tours;
 for (let t = 0; t < k; t++) {
  const f = 1 - Math.pow(t / k, 1.15) * .97; c.beginPath(); let on = false;
  for (let i = 0; i <= n; i++) {
   const [a, r] = pts[i % n]; const rr = r0 + (r * .95 - r0) * f;
   const bas = Math.sin(a) > .25; // retours pendulaires : les tours intérieurs sautent le haut
   const saute = libre(a) || (t < k * .22 && Math.sin(a) < -.12 && !o.secteur && ey > .9); void bas; // retours pendulaires : les tours extérieurs ne couvrent que le bas
   if (saute) { if (on) c.stroke(); on = false; c.beginPath(); continue; }
   const x = X(a, rr), y = Y(a, rr) + (o.affaisse || 0) * (rr / R);
   on ? c.lineTo(x, y) : c.moveTo(x, y); on = true;
  }
  if (on) c.stroke();
 }
 // moyeu
 trait(c, .7, .7); for (let t = 0; t < 4; t++) { c.beginPath(); c.ellipse(cx, cy, R * (.035 + t * .02), R * (.035 + t * .02) * ey, 0, 0, 6.2832); c.stroke(); }
 if (o.zigzag) { trait(c, .9, Math.max(2, R * .03)); c.lineJoin = 'round'; c.beginPath(); for (let i = -1; i <= 1; i += 2) { c.moveTo(cx, cy + i * R * .1); for (let j = 1; j < 11; j++) c.lineTo(cx + (j % 2 ? 1 : -1) * R * .05, cy + i * (R * .1 + j * R * .065)); } c.stroke(); }
 if (o.signal) { trait(c, .85, .9); ligne(c, cx, cy, o.signal[0], o.signal[1]); }
 return pts;
}
function sol(c, w, y, rnd) { trait(c, .35, .7); for (let x = 0; x < w; x += 3 + rnd() * 6) ligne(c, x, y + rnd() * 3, x + 2 + rnd() * 4, y + rnd() * 3); }
function tige(c, x0, y0, x1, y1, courbe = 12, ep = 2.2) { trait(c, .75, ep); c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + courbe, (y0 + y1) / 2, x1, y1); c.stroke(); }
function legende(c, x, y, t, al = 'left', taille = 11) { c.fillStyle = ENCRE + '.85)'; c.font = 'italic ' + taille + 'px "Voyages Serif", Georgia, serif'; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); }
function fleche(c, x0, y0, x1, y1) { trait(c, .55, .6); ligne(c, x0, y0, x1, y1); const a = Math.atan2(y1 - y0, x1 - x0); ligne(c, x1, y1, x1 - 5 * Math.cos(a - .4), y1 - 5 * Math.sin(a - .4)); ligne(c, x1, y1, x1 - 5 * Math.cos(a + .4), y1 - 5 * Math.sin(a + .4)); }

const PLANCHES = {
 'orbe'(c, w, h) { const R = Math.min(w, h) * .36; orbe(c, w / 2, h * .45, R, { rayons: 30, tours: 34 }); tige(c, w * .08, h, w * .12, 0, 10, 3); tige(c, w * .92, h, w * .88, 0, -8, 3); bestiole(c, w / 2, h * .45, R * .14, Math.PI); },
 'orbe-zigzag'(c, w, h) { const R = Math.min(w, h) * .36; orbe(c, w / 2, h * .48, R, { rayons: 34, tours: 30, moyeuHaut: .1, zigzag: true, graine: 3 }); for (let i = 0; i < 6; i++) tige(c, w * (.05 + i * .02), h, w * (.03 + i * .03), h * (.05 + i * .03), 6 - i * 2, 1.4); bestiole(c, w / 2, h * .48, R * .16, Math.PI, { pattes: [1.4, 1.3, .7, 1.2] }); },
 'orbe-secteur'(c, w, h) { const R = Math.min(w, h) * .36, cx = w / 2, cy = h * .5; trait(c, .6, 6); ligne(c, w * .82, 0, w * .82, h); ligne(c, 0, h * .06, w, h * .06); orbe(c, cx, cy, R, { rayons: 28, tours: 28, secteur: [-1.4, .38], signal: [w * .79, h * .1], graine: 5 }); bestiole(c, w * .79, h * .12, R * .12, -.6); legende(c, w * .52, h * .08, 'fil-signal', 'right', 10); },
 'orbe-horizontal'(c, w, h) { const R = Math.min(w, h * 2) * .4; tige(c, w * .06, h, w * .1, h * .3, 4, 2.5); tige(c, w * .94, h, w * .9, h * .25, -4, 2.5); orbe(c, w / 2, h * .5, R, { rayons: 20, tours: 18, moyeuHaut: 0, ecrase: .36, graine: 9 }); trait(c, .85, 1.6); ligne(c, w / 2 - R * .3, h * .5, w / 2 + R * .3, h * .5); bestiole(c, w / 2, h * .52, R * .09, 1.5708, { pattes: [1.8, .8, .6, .9], abdo: [.14, .34] }); },
 'orbe-dore'(c, w, h) { const R = Math.min(w, h) * .4; orbe(c, w / 2, h * .38, R, { rayons: 46, tours: 44, moyeuHaut: .5, dore: true, graine: 11 }); bestiole(c, w / 2, h * .38, R * .2, Math.PI, { pattes: [1.7, 1.5, .8, 1.4], abdo: [.18, .45] }); },
 'triangle'(c, w, h) {
  const ax = w * .3, ay = h * .5, pts = [[w * .88, h * .1], [w * .9, h * .37], [w * .9, h * .63], [w * .88, h * .9]];
  trait(c, .7, 3); ligne(c, w * .02, h * .2, w * .12, h * .8); ligne(c, w * .95, 0, w * .97, h);
  trait(c, .7, .8); for (const p of pts) ligne(c, ax, ay, p[0], p[1]);
  c.strokeStyle = LAVIS + '.8)'; c.lineWidth = 1.3; for (let k = 1; k <= 14; k++) { const f = .18 + k / 15 * .82; c.beginPath(); pts.forEach((p, i) => { const x = ax + (p[0] - ax) * f, y = ay + (p[1] - ay) * f; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
  trait(c, .85, .9); ligne(c, ax, ay, w * .17, ay); c.beginPath(); c.moveTo(w * .17, ay); c.quadraticCurveTo(w * .14, ay + h * .09, w * .09, ay + h * .02); c.stroke();
  bestiole(c, w * .18, ay, Math.min(w, h) * .05, -1.5708); legende(c, w * .5, h * .95, 'fil de contrôle tendu', 'center', 10);
 },
 'nappe'(c, w, h) {
  const rnd = alea(4), cx = w / 2, cy = h * .56, rx = w * .42, ry = h * .16;
  for (let i = 0; i < 5; i++) tige(c, w * (.08 + i * .21), h, w * (.05 + i * .22), h * (.08 + rnd() * .15), (rnd() - .5) * 20, 1.6);
  trait(c, .28, .5); for (let i = 0; i < 520; i++) { const a = rnd() * 6.2832, r = Math.sqrt(rnd()); const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r - (1 - r * r) * h * .06; const b = rnd() * 6.2832, l = 6 + rnd() * 14; ligne(c, x, y, x + Math.cos(b) * l, y + Math.sin(b) * l * .4); }
  trait(c, .32, .5); for (let i = 0; i < 40; i++) { const x = cx + (rnd() - .5) * rx * 1.8, y = cy - ry * .4 - rnd() * h * .4; ligne(c, x, y, x + (rnd() - .5) * 60, y - rnd() * 50); }
  c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 80; i++) { const a = rnd() * 6.2832, r = Math.sqrt(rnd()); rond(c, cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r - (1 - r * r) * h * .06, .8 + rnd() * 1.4, true); }
  bestiole(c, cx + 10, cy + ry * .1, Math.min(w, h) * .06, Math.PI, { abdo: [.2, .3] }); legende(c, w * .96, h * .2, 'fils de rabattage', 'right', 10);
 },
 'entonnoir'(c, w, h) {
  const rnd = alea(8), fx = w * .78, fy = h * .5;
  for (let i = 0; i < 9; i++) tige(c, w * rnd(), h, w * rnd(), h * (.05 + rnd() * .3), (rnd() - .5) * 30, 1.2 + rnd());
  trait(c, .25, .5); for (let i = 0; i < 700; i++) { const u = rnd(), v = rnd() - .5; const x = w * .08 + u * (fx - w * .08), y = fy + v * h * .5 * (1 - u * .8) + Math.sin(u * 3) * h * .04; const b = rnd() * 6.2832, l = 5 + rnd() * 10; ligne(c, x, y, x + Math.cos(b) * l, y + Math.sin(b) * l * .35); }
  c.fillStyle = ENCRE + '.12)'; c.beginPath(); c.moveTo(fx - w * .05, fy - h * .1); c.quadraticCurveTo(fx + w * .1, fy - h * .08, w, fy - h * .02); c.lineTo(w, fy + h * .05); c.quadraticCurveTo(fx + w * .1, fy + h * .1, fx - w * .05, fy + h * .1); c.fill(); trait(c, .5, .8); c.stroke();
  trait(c, .3, .5); for (let i = 0; i < 30; i++) { const x = w * rnd(), y = h * rnd() * .3; ligne(c, x, y, x + (rnd() - .5) * 80, y + rnd() * 40); }
  bestiole(c, fx - w * .06, fy, Math.min(w, h) * .08, -1.5708, { abdo: [.18, .34] }); legende(c, w * .97, fy + h * .14, 'sortie arrière', 'right', 10);
 },
 'fouillis'(c, w, h) {
  const rnd = alea(12); trait(c, .7, 4); ligne(c, w * .06, 0, w * .06, h); ligne(c, 0, h * .05, w, h * .05); sol(c, w, h * .94, rnd);
  const P = []; for (let i = 0; i < 30; i++) P.push([w * (.08 + rnd() * .7), h * (.06 + rnd() * .45)]);
  trait(c, .4, .55); for (let i = 0; i < 70; i++) { const a = P[(rnd() * P.length) | 0], b = P[(rnd() * P.length) | 0]; ligne(c, a[0], a[1], b[0], b[1]); }
  for (let i = 0; i < 9; i++) { const a = P[(rnd() * P.length) | 0], x = a[0], yb = h * .93; trait(c, .55, .6); ligne(c, x, a[1], x + (rnd() - .5) * 12, yb); c.fillStyle = ENCRE + '.7)'; for (let k = 0; k < 4; k++) rond(c, x + (rnd() - .5) * 8, yb - 4 - k * 7, 1.3, true); }
  bestiole(c, w * .4, h * .3, Math.min(w, h) * .07, Math.PI, { abdo: [.3, .32] }); legende(c, w * .96, h * .8, 'fils à ressort', 'right', 10);
 },
 'chaussette'(c, w, h) {
  const rnd = alea(15), sy = h * .38; c.fillStyle = SEPIA + '.13)'; c.fillRect(0, sy, w, h - sy); sol(c, w, sy, rnd);
  for (let i = 0; i < 40; i++) { c.fillStyle = SEPIA + (.15 + rnd() * .2) + ')'; rond(c, w * rnd(), sy + (h - sy) * rnd(), 1 + rnd() * 4, true); }
  for (let i = 0; i < 12; i++) tige(c, w * rnd(), sy, w * rnd(), h * rnd() * .3, (rnd() - .5) * 20, 1);
  c.fillStyle = 'rgba(240,232,214,.9)'; trait(c, .7, 1.2); c.beginPath(); c.moveTo(w * .3, h * .95); c.quadraticCurveTo(w * .26, h * .6, w * .32, sy); c.quadraticCurveTo(w * .55, sy - h * .06, w * .8, sy - h * .02); c.lineTo(w * .8, sy - h * .07); c.quadraticCurveTo(w * .5, sy - h * .14, w * .27, sy - h * .04); c.quadraticCurveTo(w * .2, h * .6, w * .24, h * .95); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = SEPIA + '.35)'; for (let i = 0; i < 60; i++) rond(c, w * (.3 + rnd() * .48), sy - h * (.03 + rnd() * .06), .8 + rnd() * 1.4, true);
  bestiole(c, w * .27, h * .82, Math.min(w, h) * .09, 0, { pattes: [.8, .8, .7, .8], abdo: [.26, .32] }); legende(c, w * .62, sy - h * .18, 'chaussette aérienne', 'center', 10);
 },
 'cloche'(c, w, h) {
  const rnd = alea(17), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, LAVIS + '.18)'); g.addColorStop(1, LAVIS + '.4)'); c.fillStyle = g; c.fillRect(0, h * .08, w, h);
  trait(c, .5, .8); c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .08 + Math.sin(x * .08) * 2); c.stroke();
  for (let i = 0; i < 7; i++) { const x = w * (.05 + i * .15); trait(c, .55, 1.4); c.beginPath(); c.moveTo(x, h); for (let y = h; y > h * .2; y -= 12) c.lineTo(x + Math.sin(y * .05 + i) * 6, y); c.stroke(); }
  c.fillStyle = 'rgba(235,240,245,.85)'; trait(c, .6, 1); c.beginPath(); c.ellipse(w * .5, h * .55, w * .14, h * .15, 0, Math.PI, 0); c.lineTo(w * .64, h * .6); c.quadraticCurveTo(w * .5, h * .64, w * .36, h * .6); c.closePath(); c.fill(); c.stroke();
  trait(c, .4, .5); for (let i = 0; i < 14; i++) ligne(c, w * (.38 + rnd() * .24), h * (.45 + rnd() * .1), w * (.25 + rnd() * .5), h * (.3 + rnd() * .5));
  c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 6; i++) rond(c, w * (.75 + rnd() * .05), h * (.2 + i * .07), 1.5 + rnd() * 2, true);
  bestiole(c, w * .5, h * .52, Math.min(w, h) * .07, Math.PI); legende(c, w * .5, h * .78, 'cloche d’air', 'center', 10);
 },
 'bolas'(c, w, h) {
  c.fillStyle = 'rgba(30,40,60,.10)'; c.fillRect(0, 0, w, h); trait(c, .75, 3); tige(c, w * .1, h, w * .14, 0, 10, 3); tige(c, w * .9, h, w * .86, 0, -10, 3);
  trait(c, .8, .9); ligne(c, w * .13, h * .3, w * .87, h * .28); const sx = w * .48, sy = h * .29;
  bestiole(c, sx, sy + 6, Math.min(w, h) * .08, Math.PI, { abdo: [.38, .36] }); trait(c, .7, .7); ligne(c, sx + 8, sy + 10, sx + 28, sy + h * .32);
  c.fillStyle = 'rgba(255,248,220,.95)'; trait(c, .8, .8); rond(c, sx + 28, sy + h * .32 + 4, 5, true); rond(c, sx + 28, sy + h * .32 + 4, 5, false);
  trait(c, .6, .8); c.beginPath(); c.ellipse(w * .72, h * .7, 12, 6, -.3, 0, 6.2832); c.stroke(); ligne(c, w * .72 - 4, h * .7, w * .72 - 14, h * .7 - 12); ligne(c, w * .72 + 4, h * .7, w * .72 + 16, h * .7 - 10);
  c.setLineDash([2, 4]); fleche(c, w * .85, h * .85, w * .74, h * .74); c.setLineDash([]); legende(c, w * .62, h * .5, 'goutte gluante', 'left', 10);
 },
 'filet'(c, w, h) {
  c.fillStyle = 'rgba(30,40,60,.10)'; c.fillRect(0, 0, w, h); tige(c, w * .2, 0, w * .8, h * .05, 10, 2.5); const cx = w * .5, cy = h * .42, s = Math.min(w, h);
  trait(c, .6, .6); ligne(c, w * .35, h * .04, cx, cy - s * .12); ligne(c, w * .65, h * .05, cx, cy - s * .12);
  if (araigneeVisible()) { c.fillStyle = ENCRE + '.9)'; c.beginPath(); c.ellipse(cx, cy - s * .06, s * .02, s * .1, 0, 0, 6.2832); c.fill(); trait(c, .85, 1); for (const sg of [-1, 1]) { ligne(c, cx, cy + s * .02, cx + sg * s * .14, cy + s * .14); ligne(c, cx, cy + s * .03, cx + sg * s * .12, cy + s * .26); ligne(c, cx, cy - s * .08, cx + sg * s * .2, cy - s * .2); }
   c.fillStyle = 'rgba(250,230,170,.95)'; rond(c, cx - s * .012, cy + s * .045, s * .012, true); rond(c, cx + s * .012, cy + s * .045, s * .012, true); } else { c.fillStyle = 'rgba(255,214,140,.9)'; rond(c, cx, cy, 3, true); }
  c.strokeStyle = LAVIS + '.85)'; c.lineWidth = 1.1; const q = [[cx - s * .14, cy + s * .14], [cx + s * .14, cy + s * .14], [cx + s * .12, cy + s * .26], [cx - s * .12, cy + s * .26]];
  for (let i = 0; i <= 6; i++) { const f = i / 6; ligne(c, q[0][0] + (q[1][0] - q[0][0]) * f, q[0][1], q[3][0] + (q[2][0] - q[3][0]) * f, q[3][1]); ligne(c, q[0][0] + (q[3][0] - q[0][0]) * f, q[0][1] + (q[3][1] - q[0][1]) * f, q[1][0] + (q[2][0] - q[1][0]) * f, q[1][1] + (q[2][1] - q[1][1]) * f); }
  sol(c, w, h * .92, alea(3)); c.fillStyle = 'rgba(255,255,255,.85)'; rond(c, cx, h * .9, 4, true); legende(c, w * .96, h * .5, 'filet laineux', 'right', 10);
 },
 'riviere'(c, w, h) {
  const g = c.createLinearGradient(0, h * .7, 0, h); g.addColorStop(0, LAVIS + '.15)'); g.addColorStop(1, LAVIS + '.4)'); c.fillStyle = g; c.fillRect(0, h * .72, w, h);
  trait(c, .4, .6); for (let i = 0; i < 12; i++) { const y = h * (.76 + i * .02); ligne(c, w * Math.random(), y, w * Math.random(), y); }
  for (const sx of [0, 1]) for (let i = 0; i < 4; i++) tige(c, sx ? w - i * 8 : i * 8, h * .75, sx ? w - 20 - i * 6 : 20 + i * 6, 0, sx ? -8 : 8, 3);
  trait(c, .8, 1); ligne(c, w * .04, h * .12, w * .96, h * .14); ligne(c, w * .5, h * .13, w * .5, h * .25);
  orbe(c, w * .5, h * .42, Math.min(w, h) * .18, { rayons: 32, tours: 28, moyeuHaut: .15, epais: .8, graine: 21 }); legende(c, w * .5, h * .07, 'fil de pont : plus de 25 m', 'center', 10);
 },
 'ballon'(c, w, h) {
  const rnd = alea(23); for (let i = 0; i < 14; i++) tige(c, w * (.02 + i * .07 + rnd() * .03), h, w * (.03 + i * .07), h * (.45 + rnd() * .35), (rnd() - .5) * 24, 1.1);
  const tx = w * .3, ty = h * .5; tige(c, tx, h, tx, ty, 4, 1.6); bestiole(c, tx, ty - 6, Math.min(w, h) * .05, 0);
  trait(c, .45, .5); for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(tx, ty - 10); c.bezierCurveTo(tx + 20 + i * 8, ty - 60, tx + 40 + i * 20, ty - 90 - i * 6, tx + 90 + i * 30, ty - 140 - i * 10); c.stroke(); }
  for (let k = 0; k < 4; k++) { const x = w * (.55 + rnd() * .4), y = h * (.08 + rnd() * .25); trait(c, .35, .5); ligne(c, x, y, x + 30, y - 25); ligne(c, x, y, x + 35, y - 15); c.fillStyle = ENCRE + '.8)'; rond(c, x, y, 1.6, true); }
 },
 'songe'(c, w, h) {
  const g = c.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, w * .6); g.addColorStop(0, 'rgba(170,120,220,.25)'); g.addColorStop(1, 'rgba(40,20,80,.12)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const R = Math.min(w, h) * .38; c.strokeStyle = 'rgba(110,70,160,.55)'; c.lineWidth = .7;
  for (let k = 0; k < 7; k++) { c.beginPath(); for (let t = 0; t <= 400; t++) { const a = t / 400 * 6.2832, r = R * Math.abs(Math.cos(3.5 * a)) * (.4 + k * .09); const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r; t ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  c.strokeStyle = 'rgba(200,150,60,.6)'; for (let t = 0; t < 90; t++) { const a = t * 2.39996, r = Math.sqrt(t) * R * .1; rond(c, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 1.4, false); }
 },
 // notions
 'glandes'(c, w, h) {
  // schéma : abdomen en coupe, sept glandes reliées aux six filières (légendes posées par le code, image de planche si présente)
  const img = PLANCHE_IMG.glandes; if (img && img.complete && img.naturalWidth) {
   // image générée sans texte : légendes posées par le code ; sans calage (GLANDES_LEGENDES.calibre), une liste à côté, sans traits
   const cal = GLANDES_LEGENDES.calibre === true, etroit = !cal && w < 480, zw = cal || etroit ? w : w * .64, zh = etroit ? h * .56 : h, s = Math.min(zw / img.naturalWidth, zh / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s, ox = (zw - iw) / 2, oy = (zh - ih) / 2;
   c.drawImage(img, ox, oy, iw, ih);
   if (cal) { for (const L of GLANDES_LEGENDES) { const x = ox + L.x * iw, y = oy + L.y * ih; trait(c, .7, .6); ligne(c, x, y, ox + L.tx * iw, oy + L.ty * ih); legende(c, ox + L.tx * iw + (L.tx > .5 ? 3 : -3), oy + L.ty * ih, L.nom, L.tx > .5 ? 'left' : 'right', 10); } return; }
   const usages = ['fil de sécurité, cadre, rayons', 'spirale provisoire', 'axe de la spirale collante', 'glu', 'attaches, cément', 'emmaillotage', 'cocon (femelle)'];
   GLANDES_LEGENDES.slice(0, 7).forEach((L, k) => { const x = etroit ? 8 + (k % 2) * w / 2 : zw + 6, y = etroit ? zh + 14 + Math.floor(k / 2) * (h - zh - 10) / 4 : h * (.1 + k * .125); legende(c, x, y, L.nom, 'left', 11); c.fillStyle = ENCRE + '.6)'; c.font = '10px "Voyages Sans", system-ui, sans-serif'; c.fillText(usages[k], x, y + 12); });
   return;
  }
  const cx = w * .46, cy = h * .5, ax = w * .3, ay = h * .32; c.fillStyle = 'rgba(236,224,200,.6)'; trait(c, .75, 1.2); c.beginPath(); c.ellipse(cx, cy, ax, ay, 0, 0, 6.2832); c.fill(); c.stroke();
  const fx = cx + ax * .95, fy = cy; // filières à droite
  const G = [['ampullacées majeures', -.55, -.2, 11, '#8a5a2b'], ['ampullacées mineures', -.35, -.55, 7, '#a0744a'], ['flagelliformes', -.6, .35, 8, '#6f7f86'], ['agrégées', -.2, .5, 12, '#5f8a8a'], ['piriformes', .2, -.6, 4, '#8b6b4b'], ['aciniformes', .3, .55, 4, '#9a8a6a'], ['tubuliformes', -.75, .02, 9, '#7a6a8a']];
  G.forEach(([nom, gx, gy, r, col], i) => { const x = cx + gx * ax, y = cy + gy * ay; c.fillStyle = col + '99'; trait(c, .6, .7); c.beginPath(); c.ellipse(x, y, r * 1.4, r, 0, 0, 6.2832); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x + r, y); c.quadraticCurveTo((x + fx) / 2, y * .5 + fy * .5 + (i - 3) * 2, fx - 4, fy + (i - 3) * 2.5); c.stroke(); const lx = i < 4 ? w * .02 : w * .98, ly = h * (.08 + (i % 4) * .28) + (i >= 4 ? h * .12 : 0); trait(c, .35, .5); ligne(c, x, y, i < 4 ? lx + 92 : lx - 78, ly); legende(c, lx + (i < 4 ? 0 : 0), ly - 7, nom, i < 4 ? 'left' : 'right', 10); });
  c.fillStyle = ENCRE + '.85)'; for (let k = -1; k <= 1; k++) { rond(c, fx + 4, fy + k * 6, 2.5, true); }
  legende(c, fx + 10, fy + 26, 'filières', 'left', 10);
 },
 'etapes'(c, w, h) {
  const cols = 4, rows = 2, cw = w / cols, ch = h / rows;
  for (let i = 0; i < 8; i++) { const ox = (i % cols) * cw, oy = Math.floor(i / cols) * ch, cx = ox + cw / 2, cy = oy + ch * .48, R = Math.min(cw, ch) * .33; c.save(); c.beginPath(); c.rect(ox, oy, cw, ch); c.clip();
   trait(c, .7, .9); if (i === 0) { c.setLineDash([3, 3]); ligne(c, ox + 6, cy - R, ox + cw - 6, cy - R * .9); c.setLineDash([]); }
   if (i >= 1) ligne(c, ox + 6, cy - R, ox + cw - 6, cy - R * .9);
   if (i === 1) { ligne(c, cx, cy - R * .95, cx, cy); ligne(c, cx, cy, cx, cy + R); }
   if (i >= 2) { c.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * 6.2832 - 1.3; const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
   if (i >= 3) { trait(c, .55, .6); for (let k = 0; k < (i === 3 ? 10 : 20); k++) { const a = k / 20 * 6.2832; ligne(c, cx, cy, cx + Math.cos(a) * R * .92, cy + Math.sin(a) * R * .92); } }
   if (i >= 4) { trait(c, .7, .6); for (let t = 1; t < 4; t++) rond(c, cx, cy, R * .04 * t); }
   if (i === 5 || i === 6) { trait(c, .5, .6); c.beginPath(); for (let t = 0; t < 200; t++) { const a = t * .12, r = R * (.2 + t / 200 * .7); t ? c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.stroke(); }
   if (i >= 6) { trait(c, .4, .45); for (let t = 0; t < (i === 6 ? 7 : 12); t++) rond(c, cx, cy, R * (.9 - t * .055)); }
   if (i === 7) bestiole(c, cx, cy, R * .22, Math.PI);
   legende(c, cx, oy + ch - 9, (i + 1) + '. ' + ['pont', 'Y', 'cadre', 'rayons', 'moyeu', 'auxiliaire', 'capture', 'affût'][i], 'center', 10); c.restore(); }
 },
 'perles'(c, w, h) {
  const y1 = h * .28, y2 = h * .68; trait(c, .8, 1); ligne(c, w * .04, y1, w * .96, y1); c.fillStyle = 'rgba(160,200,210,.55)'; c.fillRect(w * .04, y1 - 3, w * .92, 6); legende(c, w * .04, y1 - 16, 'juste posée : un manchon de glu', 'left', 10);
  fleche(c, w * .5, y1 + 14, w * .5, y2 - 24);
  trait(c, .8, .8); ligne(c, w * .04, y2, w * .96, y2); let x = w * .06, k = 0; while (x < w * .95) { const big = k % 2 === 0, r = big ? 7 : 2.4; const g = c.createRadialGradient(x - r * .3, y2 - r * .3, r * .1, x, y2, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(120,170,190,.6)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y2 + (big ? 1.5 : 0), r, r * (big ? 1.08 : 1), 0, 0, 6.2832); c.fill(); trait(c, .5, .5); c.stroke(); x += big ? 20 : 11; k++; }
  legende(c, w * .04, y2 + 22, 'quelques secondes plus tard : des perles, grosses et petites', 'left', 10);
 },
 'vibrations'(c, w, h) {
  const cx = w * .4, cy = h * .5, R = Math.min(w, h) * .4; orbe(c, cx, cy, R, { rayons: 24, tours: 16, moyeuHaut: .05, epais: .8, graine: 31 }); bestiole(c, cx, cy, R * .16, Math.PI);
  const a = -.4, px = cx + Math.cos(a) * R * .8, py = cy + Math.sin(a) * R * .8; c.fillStyle = ENCRE + '.85)'; rond(c, px, py, 3.5, true);
  c.strokeStyle = SEPIA + '.8)'; c.lineWidth = 1.3; for (let k = 1; k <= 5; k++) { const f = 1 - k * .16; const x = cx + Math.cos(a) * R * .8 * f, y = cy + Math.sin(a) * R * .8 * f; c.beginPath(); c.arc(x, y, 4 + k * 1.2, a + 1.2, a + 5.08); c.stroke(); }
  legende(c, px + 8, py - 10, 'proie', 'left', 10);
  const lx = w * .86, ly = h * .3; trait(c, .8, 2.5); ligne(c, lx - 30, ly + 70, lx, ly); ligne(c, lx, ly, lx + 6, ly - 50); trait(c, .8, .8); for (let i = 0; i < 6; i++) ligne(c, lx - 2 + i * 1.6, ly + 6 - i * 3, lx + 6 + i * 1.6, ly + 4 - i * 3); legende(c, lx, ly + 90, 'organe lyriforme', 'center', 10);
 },
 'tenacite'(c, w, h) {
  const D = [['acier', 6], ['Kevlar', 50], ['nylon', 80], ['soie d’épeire', 160], ['soie de Darwin', 354]]; const mx = 354, x0 = w * .32, bw = w * .62, bh = h / D.length * .55;
  D.forEach(([n, v], i) => { const y = h * .08 + i * h / D.length; c.fillStyle = i >= 3 ? SEPIA + '.55)' : ENCRE + '.25)'; c.fillRect(x0, y, Math.max(2, bw * v / mx), bh); trait(c, .6, .6); c.strokeRect(x0, y, Math.max(2, bw * v / mx), bh); legende(c, x0 - 6, y + bh / 2, n, 'right', 11); legende(c, x0 + Math.max(2, bw * v / mx) + 5, y + bh / 2, String(v), 'left', 10); });
  legende(c, w * .5, h * .97, 'ténacité : énergie absorbée avant rupture (MJ/m³)', 'center', 10);
 },
 'laine'(c, w, h) {
  const y = h * .42; trait(c, .8, 1); ligne(c, w * .04, y - 2, w * .96, y - 2); ligne(c, w * .04, y + 2, w * .96, y + 2);
  c.strokeStyle = LAVIS + '.8)'; c.lineWidth = .5; const rnd = alea(41); for (let k = 0; k < 40; k++) { c.beginPath(); for (let x = w * .04; x < w * .96; x += 2) { const p = (x / 40) % 1; const env = 6 + 10 * Math.pow(Math.sin(p * Math.PI), 2); c.lineTo(x, y + Math.sin(x * (.3 + rnd() * .2) + k) * env * (.4 + rnd() * .6)); } c.stroke(); }
  legende(c, w * .04, y - 30, 'fil cribellé : des milliers de nanofibres en duvet', 'left', 10);
  const by = h * .82; trait(c, .8, 3); ligne(c, w * .15, by, w * .7, by - 10); trait(c, .8, 1); for (let i = 0; i < 16; i++) { const x = w * (.3 + i * .022); ligne(c, x, by - 6 - (x - w * .15) * .018, x + 4, by - 20 - (x - w * .15) * .018); } legende(c, w * .72, by - 8, 'calamistrum (patte IV)', 'left', 10);
 },
 'mue'(c, w, h) {
  trait(c, .7, .8); ligne(c, w * .35, 0, w * .35, h * .3); ligne(c, w * .65, 0, w * .65, h * .3);
  c.save(); c.globalAlpha = .45; bestiole(c, w * .35, h * .42, Math.min(w, h) * .2, Math.PI); c.restore();
  bestiole(c, w * .65, h * .5, Math.min(w, h) * .22, Math.PI); legende(c, w * .35, h * .85, 'vieille peau (exuvie)', 'center', 10); legende(c, w * .65, h * .92, 'l’araignée, encore molle', 'center', 10);
 },
 'yeux'(c, w, h) {
  const tete = (cx, cy, r, yeux, nom) => { c.fillStyle = 'rgba(120,90,60,.25)'; trait(c, .7, 1); c.beginPath(); c.ellipse(cx, cy, r, r * .8, 0, 0, 6.2832); c.fill(); c.stroke(); for (const [x, y, s] of yeux) { c.fillStyle = ENCRE + '.9)'; rond(c, cx + x * r, cy + y * r, s * r, true); c.fillStyle = 'rgba(255,255,255,.8)'; rond(c, cx + x * r - s * r * .3, cy + y * r - s * r * .3, s * r * .25, true); } legende(c, cx, cy + r + 14, nom, 'center', 10); };
  const r = Math.min(w / 7, h / 3);
  tete(w * .18, h * .42, r, [[-.18, -.2, .07], [.18, -.2, .07], [-.15, .02, .07], [.15, .02, .07], [-.55, -.1, .06], [.55, -.1, .06], [-.52, .05, .05], [.52, .05, .05]], 'épeire');
  tete(w * .5, h * .42, r, [[-.32, .05, .26], [.32, .05, .26], [-.12, -.45, .05], [.12, -.45, .05], [-.6, -.2, .05], [.6, -.2, .05], [-.65, .05, .04], [.65, .05, .04]], 'deinopis');
  tete(w * .82, h * .42, r, [[-.22, -.05, .2], [.22, -.05, .2], [-.55, -.1, .09], [.55, -.1, .09], [-.7, -.45, .04], [.7, -.45, .04], [-.75, -.62, .06], [.75, -.62, .06]], 'araignée sauteuse');
 },
 'cheliceres'(c, w, h) {
  const cx = w / 2, cy = h * .35, s = Math.min(w, h); c.fillStyle = 'rgba(120,90,60,.28)'; trait(c, .75, 1.2);
  for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(cx + sg * s * .1, cy, s * .09, s * .18, sg * .1, 0, 6.2832); c.fill(); c.stroke(); c.beginPath(); c.moveTo(cx + sg * s * .1, cy + s * .17); c.quadraticCurveTo(cx + sg * s * .14, cy + s * .32, cx + sg * s * .02, cy + s * .34); c.lineWidth = 3; c.stroke(); c.lineWidth = 1.2; }
  c.fillStyle = SEPIA + '.4)'; for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(cx + sg * s * .1, cy - s * .05, s * .035, s * .07, 0, 0, 6.2832); c.fill(); }
  legende(c, cx + s * .22, cy - s * .05, 'glande à venin', 'left', 10); legende(c, cx + s * .22, cy + s * .3, 'crochet', 'left', 10);
 },
 'pluie'(c, w, h) {
  const cx = w * .5, cy = h * .45, R = Math.min(w, h) * .36; orbe(c, cx, cy, R, { rayons: 26, tours: 22, affaisse: 6, graine: 51 });
  const rnd = alea(52); c.strokeStyle = LAVIS + '.6)'; c.lineWidth = 1; for (let i = 0; i < 40; i++) { const x = w * rnd(), y = h * rnd(); ligne(c, x, y, x - 3, y + 14); }
  for (let i = 0; i < 30; i++) { const a = rnd() * 6.2832, r = R * (.2 + rnd() * .75); const g = c.createRadialGradient(0, 0, 0, 0, 0, 4); void g; c.fillStyle = 'rgba(200,225,235,.85)'; trait(c, .5, .5); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r + 3; rond(c, x, y, 2 + rnd() * 2.5, true); rond(c, x, y, 2 + rnd() * 2.5, false); }
 },
 'recyclage'(c, w, h) {
  const cx = w * .42, cy = h * .5, R = Math.min(w, h) * .38; c.save(); c.beginPath(); c.rect(0, 0, w * .55, h); c.clip(); orbe(c, cx, cy, R, { rayons: 26, tours: 24, graine: 61 }); c.restore();
  trait(c, .6, .7); for (let i = 0; i < 26; i++) { const a = -1.4 + i * .11; ligne(c, cx + Math.cos(a) * R * .2, cy + Math.sin(a) * R * .2, w * .62, cy + (i - 13) * 2); }
  c.fillStyle = ENCRE + '.25)'; trait(c, .7, 1); rond(c, w * .64, cy, 9, true); rond(c, w * .64, cy, 9, false); bestiole(c, w * .7, cy, Math.min(w, h) * .09, -1.5708);
  c.fillStyle = 'rgba(214,170,40,.85)'; const rnd = alea(62); for (let i = 0; i < 14; i++) { const x = cx + (rnd() - .7) * R, y = cy + (rnd() - .5) * R * 1.6; rond(c, x, y, 1.6, true); } legende(c, w * .96, h * .9, 'grains de pollen', 'right', 10);
 },
 'idees'(c, w, h) { c.fillStyle = ENCRE + '.18)'; c.font = 'italic ' + Math.round(h * .7) + 'px "Voyages Serif", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w * .5, h * .52); bestiole(c, w * .5, h * .3, Math.min(w, h) * .1, 0); trait(c, .6, .6); ligne(c, w * .5, 0, w * .5, h * .24); },
};
// Légendes de la planche des glandes (image ar-glandes.png) : x, y = point sur la glande ; tx, ty = position du texte (fractions de l'image).
// À ajuster une fois l'image reçue : la planche est générée « sans texte ».
const GLANDES_LEGENDES = [
 { nom: 'ampullacées majeures', x: .42, y: .38, tx: .06, ty: .12 }, { nom: 'ampullacées mineures', x: .5, y: .3, tx: .06, ty: .24 },
 { nom: 'flagelliformes', x: .4, y: .6, tx: .06, ty: .74 }, { nom: 'agrégées', x: .52, y: .64, tx: .06, ty: .86 },
 { nom: 'piriformes', x: .66, y: .4, tx: .94, ty: .14 }, { nom: 'aciniformes', x: .64, y: .6, tx: .94, ty: .8 },
 { nom: 'tubuliformes', x: .34, y: .48, tx: .06, ty: .5 }, { nom: 'filières', x: .8, y: .52, tx: .94, ty: .5 },
];
const PLANCHE_IMG = {};
function chargerImages() {
 const src = (typeof IMAGES_AR !== 'undefined' ? IMAGES_AR : window.IMAGES_AR) || {};
 for (const [cle, def] of [['glandes', 'ar-glandes.png'], ['papier', 'ar-papier.png']]) {
  if (PLANCHE_IMG[cle]) continue; const im = new Image(); im.decoding = 'async'; im.src = src[cle] || def; PLANCHE_IMG[cle] = im;
  if (cle === 'papier') im.onload = () => document.documentElement.style.setProperty('--ar-papier', 'url("' + im.src + '")');
  im.onerror = () => { PLANCHE_IMG[cle] = null; };
 }
}

// Dessine la planche d'une fiche dans un canevas aux dimensions CSS (w, h).
function planche(f, cv, w, h) {
 const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
 const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
 const v = typeof FICHES.vignette === 'function' ? FICHES.vignette(f.id) : null;
 if (v) { if (typeof v === 'string') { const im = new Image(); im.onload = () => c.drawImage(im, 0, 0, w, h); im.src = v; } else c.drawImage(v, 0, 0, w, h); return; }
 const fn = PLANCHES[f.planche]; if (fn) try { fn(c, w, h); } catch (e) { console.warn('[fiches] planche', f.id, e); }
}

// ═══════════════ L'atlas ═══════════════
const TOUTES = [...ESP.map(f => ({ ...f, type: 'espece' })), ...NOT.map(f => ({ ...f, type: 'notion' }))];
const PAR_ID = Object.fromEntries(TOUTES.map(f => [f.id, f]));
const FILTRES = ['Tout', 'Espèces', 'Notions', 'À voir chez toi', 'Orbes', 'Nappes', 'Terriers', 'Chasseuses de nuit', 'La soie', 'Les sens', 'Les toiles', 'La vie'];
let filtre = 'Tout', requete = '';
const propre = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
function correspond(f) {
 if (filtre === 'Espèces' && f.type !== 'espece') return false;
 if (filtre === 'Notions' && f.type !== 'notion') return false;
 if (filtre === 'À voir chez toi' && !f.chez) return false;
 if (!['Tout', 'Espèces', 'Notions', 'À voir chez toi'].includes(filtre) && f.groupe !== filtre) return false;
 return !requete || propre(f.nom + ' ' + (f.latin || '') + ' ' + (f.famille || '') + ' ' + f.texte).includes(propre(requete));
}
function panneau(titre, html, cle) {
 if (window.ARI_PRET && ARI.panneau) return ARI.panneau(titre, html, cle);
 // repli autonome (banc) : un simple calque
 let p = document.getElementById('ar-fiches-repli'); if (!p) { p = document.createElement('div'); p.id = 'ar-fiches-repli'; p.className = 'ar-feuille ouverte'; document.body.append(p); }
 p.innerHTML = '<div class="ar-feuille-tete"><h2>' + esc(titre) + '</h2></div><div class="ar-feuille-corps">' + html + '</div>'; return p.querySelector('.ar-feuille-corps');
}
function atlas(f0) {
 chargerImages(); if (f0) filtre = f0;
 const corps = panneau('Atlas des tisseuses', '<input id="ar-cherche" type="search" aria-label="Rechercher une fiche" placeholder="Nom, latin, mot…"><div class="ar-onglets" id="ar-filtres" role="tablist"></div><small class="ar-compte" id="ar-compte"></small><div class="ar-grille" id="ar-resultats"></div>', 'atlas');
 if (!corps) return;
 const $ = id => corps.querySelector('#' + id) || document.getElementById(id);
 const cherche = $('ar-cherche'); cherche.value = requete;
 const liste = () => {
  const r = TOUTES.filter(correspond); $('ar-compte').textContent = r.length + (r.length > 1 ? ' fiches' : ' fiche');
  const g = $('ar-resultats'); g.innerHTML = '';
  for (const f of r) {
   const b = document.createElement('button'); b.className = 'ar-carte ' + f.type; b.dataset.id = f.id;
   b.innerHTML = '<canvas aria-hidden="true"></canvas><span><b>' + esc(f.nom) + '</b><small>' + esc(f.type === 'espece' ? f.latin : f.groupe) + '</small></span>' + (f.preuve !== 'doc' ? '<i class="ar-preuve ' + f.preuve + '">' + PREUVE[f.preuve].nom + '</i>' : '');
   b.onclick = () => fiche(f.id); g.append(b);
   requestAnimationFrame(() => planche(f, b.querySelector('canvas'), 96, 72));
  }
 };
 const fl = $('ar-filtres'); fl.innerHTML = '';
 for (const n of FILTRES) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('role', 'tab'); b.className = n === filtre ? 'on' : ''; b.setAttribute('aria-selected', n === filtre); b.onclick = () => { filtre = n; fl.querySelectorAll('button').forEach(x => { x.className = x === b ? 'on' : ''; x.setAttribute('aria-selected', x === b); }); liste(); }; fl.append(b); }
 cherche.oninput = e => { requete = e.target.value; liste(); }; liste();
}
function blocRefs(refs) { if (!refs || !refs.length) return ''; return '<details class="ar-refs"><summary>Références</summary><ol>' + refs.map(k => '<li>' + esc(REFS[k] || k) + '</li>').join('') + '</ol></details>'; }
function fiche(id) {
 const f = PAR_ID[id]; if (!f) return atlas(); chargerImages();
 const sc = f.scene || f.voir || null, dispo = sc && window.ARI_PRET && ARI.sceneDisponible ? ARI.sceneDisponible(sc) : !!sc;
 const meta = f.type === 'espece'
  ? '<p class="ar-latin"><i>' + esc(f.latin) + '</i> · ' + esc(f.famille) + '</p><dl class="ar-meta"><dt>Taille</dt><dd>' + esc(f.taille) + '</dd><dt>Où, quand</dt><dd>' + esc(f.ou) + '</dd></dl>'
  : '<p class="ar-latin">' + esc(f.groupe) + '</p>';
 const corps = panneau(f.nom,
  '<div class="ar-planche"><canvas id="ar-planche" aria-label="Planche : ' + esc(f.nom) + '" role="img"></canvas></div>' + meta +
  '<span class="ar-preuve ' + f.preuve + '" title="' + esc(PREUVE[f.preuve].texte) + '">' + PREUVE[f.preuve].nom + '</span>' +
  '<p class="ar-texte">' + esc(f.texte) + '</p>' +
  (f.plus ? '<details class="ar-plus"><summary>En savoir plus</summary><p>' + esc(f.plus) + '</p></details>' : '') +
  blocRefs(f.refs) +
  (f.id === 'orbe' ? '<div class="ar-etapes">' + ETAPES.map((e, i) => '<button data-etape="' + i + '">' + (i + 1) + '. ' + esc(e.nom) + '</button>').join('') + '</div>' : '') +
  '<div class="ar-actions">' + (dispo ? '<button class="ar-cta" id="ar-voir">' + (f.type === 'espece' ? 'Voir sa toile' : 'Voir dans la scène') + '</button>' : '') +
  '<button id="ar-retour-atlas">Retour à l’atlas</button></div>', 'fiche');
 if (!corps) return;
 const q = s => corps.querySelector(s);
 const cv = q('#ar-planche'), box = cv.parentElement; const w = Math.min(560, box.clientWidth || 340), h = Math.round(w * (f.planche === 'etapes' ? .55 : f.planche === 'tenacite' ? .5 : f.planche === 'glandes' && PLANCHE_IMG.glandes && w < 480 ? 1.02 : .62));
 planche(f, cv, w, h);
 const im = PLANCHE_IMG.glandes; if (f.planche === 'glandes' && im && !im.complete) im.addEventListener('load', () => planche(f, cv, w, h), { once: true });
 if (q('#ar-voir')) q('#ar-voir').onclick = () => { if (window.ARI_PRET && ARI.ouvrirScene) ARI.ouvrirScene(sc); };
 q('#ar-retour-atlas').onclick = () => atlas();
 corps.querySelectorAll('[data-etape]').forEach(b => b.onclick = () => etape(+b.dataset.etape));
}
function etape(i) {
 const e = ETAPES[i]; if (!e) return; chargerImages();
 const corps = panneau(e.nom, '<p class="ar-latin">Chantier · étape ' + (i + 1) + ' sur 8</p><span class="ar-preuve doc">documenté</span><p class="ar-texte">' + esc(e.texte) + '</p>' +
  '<div class="ar-actions">' + (i > 0 ? '<button id="ar-et-av">‹ ' + esc(ETAPES[i - 1].nom) + '</button>' : '') + (i < 7 ? '<button id="ar-et-ap">' + esc(ETAPES[i + 1].nom) + ' ›</button>' : '') +
  '<button id="ar-et-orbe">Comment naît une toile ronde</button></div>', 'etape');
 if (!corps) return;
 const q = s => corps.querySelector(s);
 if (q('#ar-et-av')) q('#ar-et-av').onclick = () => etape(i - 1);
 if (q('#ar-et-ap')) q('#ar-et-ap').onclick = () => etape(i + 1);
 q('#ar-et-orbe').onclick = () => fiche('orbe');
}

return {
 atlas, fiche, etape, planche, liste: TOUTES, especes: ESP, notions: NOT, etapes: ETAPES, refs: REFS, preuves: PREUVE, planches: PLANCHES,
 parId: id => PAR_ID[id] || null, deScene: sc => ESP.find(f => f.scene === sc) || null, glandesLegendes: GLANDES_LEGENDES, chargerImages,
 vignette: null, // crochet : (id) → canvas | url | null, pour des vignettes rendues par le moteur (agent suivant)
};
})();
