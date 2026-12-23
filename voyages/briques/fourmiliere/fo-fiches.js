/* Fourmilière — l'atlas : 17 fiches (7 fourmis, 10 notions), relues, avec leurs sources. Format de l'atlas d'Arachnofolies : liste filtrable, recherche,
   fiche avec planche, nom latin, étiquette de preuve, texte, « en savoir plus », références, bouton « Voir dans la scène ».
   Les planches sont composées par le code : un sol photographié (ou une teinte à défaut), des objets détourés des planches d'images, et des
   fourmis dessinées en direct (dessus, lustre, antennes coudées) aux couleurs de l'espèce. Dépend de fo-interface.js (FOU.IF) pour la feuille et
   l'ouverture des scènes ; lu à l'appel. Références complètes dans REFS (forme courte). */
(function (FOU) {
  'use strict';

  const PREUVE = {
    doc: { nom: 'documenté', texte: 'Ce que dit cette fiche s’appuie sur des observations et des études publiées.' },
    int: { nom: 'interprété', texte: 'Le phénomène est réel, mais la scène le montre librement (durées, échelle, simplifications).' },
    ima: { nom: 'imaginaire', texte: 'Cette rencontre n’existe pas dans la nature : elle est imaginée pour le plaisir de la comparaison.' },
  };

  // ─────────────── Fiches ───────────────
  // couleurs : tête/thorax/gastre/pattes + lustre ; composition : décor de la planche et objets posés autour de la fourmi.
  const ESP = [
    { id: 'lasius-niger', scene: 'jardin', nom: 'Fourmi noire des jardins', latin: 'Lasius niger', famille: 'Formicidae', groupe: 'Europe', chez: true, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'jardin', col: ['#1a1511', '#17120e', '#15110d', '#241c15', 0.85], mm: 4, items: [['petits', 0, 0.84, 0.24, 0.2, 0.4], ['nourritures', 5, 0.17, 0.8, 0.14, 0], ['graines', 22, 0.86, 0.82, 0.1, 0.5]] },
      taille: 'Ouvrière 3 à 5 mm, reine environ 9 mm, mâle ailé environ 4 mm.',
      ou: 'Jardins, pelouses, trottoirs, dessous des pierres et des dalles, de mars à octobre.',
      texte: 'C’est la fourmi que tu croises sur le trottoir : noire, lustrée, à peine plus grande qu’un grain de riz. Elle ne pique pas ; dérangée, elle mord et projette parfois un peu d’acide formique. Elle adore le sucre et le miellat des pucerons, qu’elle « trait » du bout des antennes en échange de sa protection. Quand elle trouve de quoi manger, elle rentre en laissant sur le sol une piste d’odeur ; chaque sœur qui la suit la renforce. Les colonies comptent souvent quelques milliers d’ouvrières, parfois plus de dix mille.',
      plus: 'Les jeunes reines fondent leur nid seules, enfermées dans une cellule, sans rien manger : elles vivent sur leurs réserves jusqu’à la naissance des premières ouvrières. Une reine de cette espèce a vécu un peu plus de 28 ans en élevage : c’est la plus longue vie adulte documentée chez un insecte. Les vols nuptiaux de l’été, où toutes les colonies d’une région lâchent leurs ailées le même jour, attirent les oiseaux, et jusqu’aux goélands.',
      refs: ['hollwils90', 'kutter69', 'keller97', 'beckers92', 'seifert18'] },
    { id: 'lasius-flavus', scene: 'prairie', nom: 'Fourmi jaune des prés', latin: 'Lasius flavus', famille: 'Formicidae', groupe: 'Europe', chez: true, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'prairie', col: ['#c9a24a', '#c39a3f', '#bd9238', '#d6b56a', 0.55], mm: 3, items: [['petits', 1, 0.84, 0.25, 0.2, -0.3], ['vegetation', 15, 0.16, 0.82, 0.2, 0.2], ['vegetation', 12, 0.88, 0.8, 0.12, 0]] },
      taille: 'Ouvrière 2 à 4 mm, jaune pâle.',
      ou: 'Prairies anciennes, pelouses et pâturages. Vit presque entièrement sous terre.',
      texte: 'Tu ne la verras presque jamais : elle vit dans le noir. Sa colonie élève des dômes d’herbe, les « taupinières à fourmis », qui grossissent d’année en année et dépassent parfois un demi-mètre dans les vieux pâturages. Sous terre, elle élève des pucerons qui sucent les racines et vit surtout de leur miellat. Le dôme capte la chaleur du soleil et sert de couveuse : les fourmis y montent le couvain quand il fait beau.',
      plus: 'On a observé que ces fourmis gardent, l’hiver, les œufs de leurs pucerons dans le nid et les replacent sur les racines au printemps. Les dômes, vieux de plusieurs dizaines d’années, forment aussi de petits îlots secs et chauds où poussent des plantes comme le thym sauvage.',
      refs: ['seifert18', 'way63', 'pontin78'] },
    { id: 'myrmica-rubra', scene: 'europe', nom: 'Fourmi rouge', latin: 'Myrmica rubra', famille: 'Formicidae', groupe: 'Europe', chez: true, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'jardin', col: ['#a8481e', '#a14319', '#8f3a14', '#b9602f', 0.7], mm: 5, items: [['grands', 2, 0.84, 0.22, 0.2, 0.6], ['mineral', 5, 0.16, 0.8, 0.2, 0], ['litiere', 0, 0.88, 0.84, 0.12, 0.3]], epines: true },
      taille: 'Ouvrière 4 à 5 mm, rousse ; reine environ 7 mm.',
      ou: 'Pelouses fraîches, lisières, dessous des pierres et du bois mort ; jardins un peu humides.',
      texte: 'Rousse et vive, elle pique : son dard, au bout du ventre, se sent, à la différence de celui de la fourmi noire qui n’en a pas l’usage. Ses nids comptent souvent plusieurs reines et peuvent s’étendre en plusieurs nids reliés entre eux. Elle chasse de petites proies et récolte aussi du miellat. Elle fait partie des fourmis qui « parlent » en frottant deux parties de leur corps, une stridulation que le nid ressent par les vibrations du sol.',
      plus: 'Elle est au cœur d’une histoire étonnante : la chenille d’un papillon d’Europe, l’azuré, se fait adopter par un nid de Myrmica en imitant l’odeur et le chant des reines. Dans le nid, elle mange le couvain de ses hôtes, qui la soignent comme l’une des leurs. En Amérique du Nord, où elle a été introduite, la fourmi rouge est devenue envahissante.',
      refs: ['seifert18', 'barbero09'] },
    { id: 'formica-rufa', scene: 'europe', nom: 'Fourmi rousse des bois', latin: 'Formica rufa', famille: 'Formicidae', groupe: 'Europe', chez: false, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'prairie', col: ['#2a1d14', '#b0431f', '#2a1c14', '#7a3318', 0.75], mm: 8, items: [['litiere', 12, 0.84, 0.24, 0.22, 0.5], ['litiere', 23, 0.16, 0.8, 0.16, 0.3], ['litiere', 13, 0.86, 0.8, 0.14, -0.6]] },
      taille: 'Ouvrière 6 à 10 mm : thorax roux, tête et ventre sombres.',
      ou: 'Forêts de conifères et lisières. Dômes de brindilles et d’aiguilles hauts d’un mètre ou plus.',
      texte: 'Elle bâtit des dômes d’aiguilles de pin et de brindilles qui abritent des centaines de milliers d’ouvrières. Le dôme est un capteur solaire : les fourmis l’ouvrent et le referment pour garder l’intérieur autour de 25 à 30 °C. Des routes permanentes mènent aux arbres où elles élèvent des pucerons, et à leurs proies : une grande colonie rapporte des dizaines de milliers d’insectes par jour. Quand on la menace, elle se dresse et projette de l’acide formique par le bout du ventre.',
      plus: 'Elle est protégée dans plusieurs pays d’Europe : les forêts où elle vit sont mieux défendues contre les chenilles défoliatrices. L’acide formique a été isolé pour la première fois au XVIIᵉ siècle, en distillant des fourmis rousses, et son nom vient de formica, « fourmi » en latin.',
      refs: ['stockan16', 'seifert18'] },
    { id: 'atta-cephalotes', scene: 'canopee', nom: 'Fourmi coupeuse de feuilles', latin: 'Atta cephalotes', famille: 'Formicidae', groupe: 'Tropiques', chez: false, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'tropical', col: ['#6b2d17', '#6a2c16', '#5e2712', '#7d3a20', 0.6], mm: 8, epines: true, items: [['vegetation', 24, 0.83, 0.26, 0.3, 0.8], ['jardin', 0, 0.17, 0.8, 0.16, 0.4], ['jardin', 4, 0.85, 0.82, 0.14, -0.5]] },
      taille: 'Ouvrières de 2 mm (les minimes) à plus de 15 mm (les soldats) ; reine environ 2 cm.',
      ou: 'Forêts humides d’Amérique centrale et du Sud, du Costa Rica à l’Amazonie.',
      texte: 'Elles ne mangent pas les feuilles. Elles les découpent, les portent au nid, les mâchent en pulpe et en font le lit d’un champignon qu’elles cultivent : c’est lui qu’elles mangent. Une colonie compte des millions d’ouvrières de tailles très différentes : les grandes coupent, les moyennes portent, les toutes petites soignent le jardin, ou voyagent sur les feuilles pour guetter les mouches parasites. Les routes qu’elles dégagent sont visibles de loin dans la forêt.',
      plus: 'Ce champignon, cultivé sous terre, ne pousse pas ailleurs : fourmis et champignon dépendent l’un de l’autre depuis plus de cinquante millions d’années. Chaque jeune reine part avec un morceau de jardin dans une poche de sa bouche, pour fonder le suivant. Sur la cuticule des fourmis, des bactéries produisent des antibiotiques qui protègent le jardin d’un champignon parasite.',
      refs: ['holldobler11', 'schultz08', 'currie99', 'feener90'] },
    { id: 'eciton-burchellii', scene: 'bivouac', nom: 'Fourmi légionnaire', latin: 'Eciton burchellii', famille: 'Formicidae', groupe: 'Tropiques', chez: false, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'tropical', col: ['#8a2b17', '#7c2514', '#6e2010', '#9a3a22', 0.55], mm: 9, items: [['grands', 10, 0.83, 0.24, 0.26, 0.5], ['grands', 18, 0.17, 0.8, 0.18, 0.2], ['petits', 19, 0.86, 0.82, 0.14, 0]] },
      taille: 'Ouvrières de 3 à 12 mm ; soldats aux grandes mandibules en crochet ; reine sans ailes, environ 2 cm.',
      ou: 'Forêts tropicales d’Amérique centrale et du Sud, sur le sol et dans le sous-bois.',
      texte: 'Elle n’a pas de nid. Toute la colonie, de plusieurs centaines de milliers de fourmis, passe la nuit dans un « bivouac » fait de ses propres corps : des fourmis accrochées les unes aux autres, qui abritent la reine et les larves. Le jour, elle part en raid : un front de plusieurs mètres de large avance dans la litière et capture toute proie qui ne peut pas fuir, surtout d’autres insectes. Ses ouvrières sont presque aveugles : elles se guident à l’odeur et au toucher.',
      plus: 'La colonie alterne deux phases. Pendant la phase nomade, environ deux semaines, elle déménage presque chaque nuit. Pendant la phase sédentaire, environ trois semaines, elle reste en place et la reine pond en quelques jours une couvée énorme, qui peut dépasser cent mille œufs. Quand un obstacle coupe la route, des ouvrières se placent en pont vivant et ajustent sa longueur à ce que le raccourci fait gagner.',
      refs: ['schneirla71', 'couzin03', 'reid15', 'kronauer20'] },
    { id: 'linepithema-humile', scene: 'pont', nom: 'Fourmi d’Argentine', latin: 'Linepithema humile', famille: 'Formicidae', groupe: 'Europe', chez: false, preuve: 'doc',
      planche: { k: 'fourmi', sol: 'gravier', col: ['#6b4a2a', '#684627', '#5a3c21', '#7a5a38', 0.5], mm: 2.5, items: [['nourritures', 3, 0.82, 0.26, 0.22, 0.3], ['nourritures', 0, 0.2, 0.8, 0.07, 0], ['mineral', 12, 0.86, 0.8, 0.12, 0]] },
      taille: 'Ouvrière 2 à 3 mm, brun clair.',
      ou: 'Originaire d’Amérique du Sud ; introduite dans les régions chaudes et tempérées du monde, souvent près des villes.',
      texte: 'Minuscule, brune, et partout. Venue d’Amérique du Sud avec les cargaisons, elle s’est installée sur tous les continents chauds. Ses colonies ne se battent pas entre elles : des nids très éloignés se reconnaissent et coopèrent, et forment des « supercolonies ». L’une d’elles s’étire sur environ 6 000 kilomètres de côtes, le long de la Méditerranée et de l’Atlantique, de l’Italie à la côte atlantique de l’Espagne. C’est avec elle qu’a été réalisée en 1989 l’expérience du double pont.',
      plus: 'Cette absence de frontières en fait une envahisseuse redoutable : elle évince les fourmis locales, qui, elles, se disputent leur territoire et se défendent mal contre une colonie sans fin. Un ennemi sans ennemi.',
      refs: ['giraud02', 'goss89'] },
  ];

  const NOT = [
    { id: 'pistes', scene: 'europe', nom: 'La piste de phéromones', groupe: 'Les pistes', preuve: 'doc',
      planche: { k: 'piste', sol: 'prairie' },
      texte: 'Une fourmi n’a pas de carte. Quand elle a trouvé de la nourriture, elle rentre en déposant sur le sol des molécules odorantes, la phéromone de piste. Les autres la suivent et la renforcent en rentrant à leur tour. Plus il y a de passages, plus l’odeur est forte, plus elle attire : une boucle qui s’emballe. Mais l’odeur s’évapore : une piste qu’on cesse d’entretenir disparaît, et la colonie peut changer d’avis. Ce procédé, où chacun agit sur un environnement que les autres lisent, s’appelle la stigmergie.',
      plus: 'Le mot a été inventé en 1959 par un chercheur qui observait des termites. L’idée a inspiré, dans les années 1990, des programmes d’ordinateur qui cherchent le plus court chemin (« algorithmes de colonies de fourmis »), utilisés pour des tournées de livraison ou des réseaux. Dans la nature, la piste est un compromis : assez forte pour qu’on la suive, assez fragile pour qu’on puisse la quitter.',
      refs: ['grasse59', 'deneubourg90', 'dorigo96', 'beckers92'] },
    { id: 'double-pont', scene: 'pont', nom: 'Le double pont (1989)', groupe: 'Les pistes', preuve: 'int',
      planche: { k: 'pont' },
      texte: 'Entre le nid et la nourriture, on pose un pont à deux branches : l’une deux fois plus longue que l’autre. Au début, les fourmis partent à peu près moitié-moitié. Sur la branche courte, les allers-retours sont plus rapides : l’odeur y est renforcée plus souvent. En quelques minutes, presque toute la colonie passe par la courte. En 1989, des chercheurs de Bruxelles l’ont montré avec des fourmis d’Argentine : aucune fourmi ne compare les deux chemins, c’est la colonie qui choisit.',
      plus: 'Quand les deux branches sont égales, la colonie en choisit quand même une, au hasard : une brisure de symétrie. Quand on ajoute la branche courte après coup, elle l’adopte rarement : l’habitude est plus forte que le raccourci. Avec la fourmi noire des jardins, on a observé de plus des demi-tours : une fourmi qui s’écarte de la piste la rejoint en rebroussant chemin. Ici, la scène réunit ces observations dans un petit modèle.',
      refs: ['goss89', 'beckers92', 'deneubourg90'] },
    { id: 'trophallaxie', scene: 'jardin', nom: 'De bouche en bouche', groupe: 'La vie du nid', preuve: 'doc',
      planche: { k: 'trophallaxie', sol: 'jardin' },
      texte: 'Chez beaucoup de fourmis, une partie de l’estomac sert de réservoir commun : le jabot social. Une ouvrière en rentrant le remplit de liquide sucré ; au nid, elle en offre une gouttelette à une sœur, qui en offre à une autre : c’est la trophallaxie. Cela nourrit aussi les larves, la reine et les gardiennes. Quand on colore le sucre, on voit la teinte gagner la colonie en quelques heures : le nid se comporte comme un seul organisme, avec sa propre circulation.',
      plus: 'Ces échanges transportent aussi des hormones, des molécules d’odeur du nid et même de petits ARN. Avec du sucre marqué, on a suivi les échanges dans des nids de fourmi noire : chaque fourmi donne à plusieurs et reçoit de plusieurs, sans hiérarchie. La scène « La goutte de sucre » refait ce suivi, goutte après goutte.',
      refs: ['buffin09', 'leboeuf16'] },
    { id: 'nid', scene: 'jardin', nom: 'Le nid et son creusement', groupe: 'La vie du nid', preuve: 'doc',
      planche: { k: 'nid', coupe: 'jardin' },
      texte: 'Sous la pelouse, un nid est un réseau de galeries et de chambres : pour le couvain, pour les réserves, pour l’hiver. Pour le montrer, des chercheurs ont coulé de l’aluminium fondu dans des fourmilières, puis dégagé la sculpture. Ils y ont vu des formes régulières, étagées ou ramifiées, creusées par des fourmis qui n’ont pas de plan : chacune emporte une boulette de terre, la dépose, repart. Les déblais forment un monticule à l’entrée. Un nid n’est jamais fini : il se creuse, s’éboule, se rebouche.',
      plus: 'Dans les grands nids, les chambres du haut sont chauffées par le soleil, celles du bas gardent le frais ; les fourmis déplacent le couvain selon l’heure et la saison, comme un déménagement quotidien. Dans la scène, le réseau creuse et rebouche sans jamais s’arrêter, pour qu’on puisse regarder pendant des heures.',
      refs: ['tschinkel15', 'hollwils90'] },
    { id: 'couvain', scene: 'jardin', nom: 'De l’œuf à l’ouvrière, et la reine', groupe: 'La vie du nid', preuve: 'doc',
      planche: { k: 'couvain' },
      texte: 'La reine pond des œufs minuscules que les nourrices lèchent et déplacent en tas. De chaque œuf sort une larve, un ver blanc sans yeux qu’on nourrit de bouche en bouche. Puis chez beaucoup d’espèces elle se tisse un cocon : ce sont ces « œufs de fourmis » qu’on ramasse sous les pierres. À l’intérieur, la nymphe se transforme en adulte. En été, il faut plusieurs semaines. Les ouvrières sont toutes des femelles qui ne pondent pas ; une fois par an, certains nids élèvent aussi des mâles et de jeunes reines ailées.',
      plus: 'Par un jour chaud et lourd, tous les nids d’une région lâchent leurs ailées en même temps. Mâles et jeunes reines s’accouplent en vol, les mâles meurent peu après, et la reine perd ses ailes, creuse une cellule et attend seule les premières ouvrières. Elle garde en réserve le sperme de ce seul vol pendant toute sa vie, des années durant.',
      refs: ['hollwils90', 'seifert18'] },
    { id: 'pucerons', scene: 'prairie', nom: 'Les pucerons et le miellat', groupe: 'La vie du nid', preuve: 'doc',
      planche: { k: 'pucerons', sol: 'prairie' },
      texte: 'Les pucerons sucent la sève et en rejettent l’excès en gouttelettes sucrées : le miellat. Des fourmis comme la fourmi noire se postent auprès d’eux, les caressent des antennes pour faire sortir la goutte, la boivent et défendent les pucerons contre les coccinelles. Une partie du miellat est stockée dans les jabots et rapportée au nid. Un élevage où chacun trouve son compte.',
      plus: 'Certaines fourmis transportent des pucerons de plante en plante, et les mettent à l’abri dans le nid l’hiver. Le miellat peut représenter l’essentiel de ce que mange une colonie. Mais le contrat n’est pas parfait : quand le miellat vient à manquer, une fourmi peut manger un puceron.',
      refs: ['stadler05', 'way63'] },
    { id: 'jardin-fongique', scene: 'canopee', nom: 'Le jardin de champignons', groupe: 'La vie du nid', preuve: 'int',
      planche: { k: 'jardin' },
      texte: 'Dans une chambre souterraine, les feuilles rapportées sont mâchées en pulpe et déposées sur une éponge grise : le jardin. Un champignon y pousse que les fourmis cultivent comme un maraîcher : elles retirent les moisissures étrangères, apportent de la pulpe fraîche et récoltent de petits renflements riches en sucres et en protéines. C’est la nourriture de toute la colonie, larves comprises. Les déchets sont portés dans une chambre à part, loin du jardin.',
      plus: 'La scène montre le jardin de façon schématique : le vrai jardin est un massif spongieux grand comme un ballon, parfois plusieurs dizaines de chambres. Ce que montre la coupe, les gestes de soin, la pulpe et la récolte, vient des descriptions publiées ; les formes et les couleurs sont interprétées.',
      refs: ['holldobler11', 'schultz08', 'currie99'] },
    { id: 'raid', scene: 'bivouac', nom: 'Le raid et ses trois voies', groupe: 'Les pistes', preuve: 'doc',
      planche: { k: 'raid', sol: 'tropical' },
      texte: 'Dans un raid, des dizaines de milliers de fourmis avancent sur un même sentier. Elles s’y rangent en trois couloirs : deux latéraux, vers l’avant, et un central, plus large, vers le bivouac. Les fourmis chargées d’une proie, plus lentes, sont au centre ; celles qui n’ont rien à porter les évitent. Personne n’a décidé de cette organisation : il suffit que chacune s’écarte devant celle qu’elle croise. Résultat : un flux presque sans embouteillage.',
      plus: 'Quand le sentier rencontre un trou, des ouvrières se placent en pont vivant, accrochées par les pattes, et ajustent sa taille à ce que le raccourci fait gagner : plus le détour est long, plus le pont se creuse. Quand la circulation change, le pont se défait et se refait ailleurs.',
      refs: ['couzin03', 'reid15', 'kronauer20'] },
    { id: 'rencontres', scene: 'rencontres', nom: 'Quand deux sociétés se rencontrent', groupe: 'Les rencontres', preuve: 'ima',
      planche: { k: 'rencontre', sol: 'gravier' },
      texte: 'Chaque nid a son odeur de famille, que les fourmis portent sur leur cuticule et reconnaissent du bout des antennes. Une étrangère est tolérée, évitée ou attaquée selon l’espèce et la situation. Près d’une source de nourriture, deux colonies voisines se disputent parfois un territoire, avec des combats, des renforts et des morts. À l’inverse, certaines supercolonies ne connaissent pas d’étrangères. Entre espèces, les réponses vont de l’indifférence à la chasse : une colonne de légionnaires fait fuir presque tout ce qui se trouve sur son chemin.',
      plus: 'Dans le terrain des rencontres, tu mets côte à côte des fourmis qui ne se croisent jamais : une fourmi noire de nos jardins ne rencontre pas une légionnaire du Panama. Les réponses de chaque espèce (fuite, alarme, duel, chasse) sont celles que l’on décrit pour leurs cousines ; le reste est un jeu. Dans la nature, les frontières entre colonies d’une même espèce existent bel et bien, et ont été étudiées comme des stratégies territoriales.',
      refs: ['holldobler80', 'giraud02'] },
    { id: 'anatomie', scene: 'jardin', nom: 'Le corps et la démarche', groupe: 'Le corps', preuve: 'doc',
      planche: { k: 'anatomie' },
      texte: 'Trois parties : la tête, avec ses antennes coudées (le nez et les doigts de la fourmi), ses mandibules (pince, main et couteau) et ses yeux ; le thorax, qui porte les six pattes ; et le ventre, ou gastre, relié par un étroit pétiole qui lui donne sa souplesse. Dans le gastre, un estomac pour soi et, devant lui, le jabot social. Elle marche en trépied : trois pattes posées pendant que les trois autres avancent, ce qui la rend très stable sur n’importe quel sol.',
      plus: 'Une fourmi porte sans peine bien plus que son poids, et son cou est étonnamment solide : sur une fourmi à dômes d’Amérique du Nord, il n’a cédé qu’à une traction de 3 400 à 5 000 fois le poids de l’insecte. Les fourmis du désert comptent leurs pas pour retrouver le nid : en leur collant des échasses, ou en leur raccourcissant les pattes, on les fait se tromper de distance.',
      refs: ['zollikofer94', 'nguyen14', 'wittlinger06', 'hollwils90'] },
  ];

  const REFS = {
    hollwils90: 'Hölldobler B., Wilson E. O. (1990). The Ants. Harvard University Press.',
    holldobler11: 'Hölldobler B., Wilson E. O. (2011). The Leafcutter Ants: Civilization by Instinct. W. W. Norton.',
    kutter69: 'Kutter H., Stumper R. (1969). Hermann Appel, ein leidgeadelter Entomologe. Actes du 6e congrès de l’Union internationale pour l’étude des insectes sociaux, Berne : 275-279.',
    keller97: 'Keller L., Genoud M. (1997). Extraordinary lifespans in ants: a test of evolutionary theories of ageing. Nature 389 : 958-960.',
    seifert18: 'Seifert B. (2018). The Ants of Central and North Europe. Lutra Publications.',
    beckers92: 'Beckers R., Deneubourg J.-L., Goss S. (1992). Trails and U-turns in the selection of a path by the ant Lasius niger. J. Theor. Biol. 159 : 397-415.',
    way63: 'Way M. J. (1963). Mutualism between ants and honeydew-producing Homoptera. Annu. Rev. Entomol. 8 : 307-344.',
    pontin78: 'Pontin A. J. (1978). The numbers and distribution of subterranean aphids and their exploitation by the ant Lasius flavus. Ecol. Entomol. 3 : 203-207.',
    barbero09: 'Barbero F. et al. (2009). Queen ants make distinctive sounds that are mimicked by a butterfly social parasite. Science 323 : 782-785.',
    stockan16: 'Stockan J. A., Robinson E. J. H. (éd.) (2016). Wood Ant Ecology and Conservation. Cambridge University Press.',
    schultz08: 'Schultz T. R., Brady S. G. (2008). Major evolutionary transitions in ant agriculture. PNAS 105 : 5435-5440.',
    currie99: 'Currie C. R. et al. (1999). Fungus-growing ants use antibiotic-producing bacteria to control garden parasites. Nature 398 : 701-704.',
    feener90: 'Feener D. H., Moss K. A. G. (1990). Defense against parasites by hitchhikers in leaf-cutting ants. Behav. Ecol. Sociobiol. 26 : 17-29.',
    schneirla71: 'Schneirla T. C. (1971). Army Ants: A Study in Social Organization. W. H. Freeman.',
    couzin03: 'Couzin I. D., Franks N. R. (2003). Self-organized lane formation and optimized traffic flow in army ants. Proc. R. Soc. B 270 : 139-146.',
    reid15: 'Reid C. R. et al. (2015). Army ants dynamically adjust living bridges in response to a cost–benefit trade-off. PNAS 112 : 15113-15118.',
    kronauer20: 'Kronauer D. J. C. (2020). Army Ants: Nature’s Ultimate Social Hunters. Harvard University Press.',
    giraud02: 'Giraud T., Pedersen J. S., Keller L. (2002). Evolution of supercolonies: the Argentine ants of southern Europe. PNAS 99 : 6075-6079.',
    goss89: 'Goss S., Aron S., Deneubourg J.-L., Pasteels J. M. (1989). Self-organized shortcuts in the Argentine ant. Naturwissenschaften 76 : 579-581.',
    deneubourg90: 'Deneubourg J.-L., Aron S., Goss S., Pasteels J. M. (1990). The self-organizing exploratory pattern of the Argentine ant. J. Insect Behav. 3 : 159-168.',
    grasse59: 'Grassé P.-P. (1959). La reconstruction du nid et les coordinations interindividuelles chez Bellicositermes natalensis et Cubitermes sp. Insectes Sociaux 6 : 41-80.',
    dorigo96: 'Dorigo M., Maniezzo V., Colorni A. (1996). Ant system: optimization by a colony of cooperating agents. IEEE Trans. Syst. Man Cybern. B 26 : 29-41.',
    buffin09: 'Buffin A. et al. (2009). Feeding and stocking up: radio-labelled food reveals exchange patterns in ants. PLoS ONE 4 : e5919.',
    leboeuf16: 'Leboeuf A. C. et al. (2016). Oral transfer of chemical cues, growth proteins and hormones in social insects. eLife 5 : e20375.',
    tschinkel15: 'Tschinkel W. R. (2015). The architecture of subterranean ant nests: beauty and mystery underfoot. J. Bioecon. 17 : 271-291.',
    holldobler80: 'Hölldobler B., Lumsden C. J. (1980). Territorial strategies in ants. Science 210 : 732-739.',
    stadler05: 'Stadler B., Dixon A. F. G. (2005). Ecology and evolution of aphid-ant interactions. Annu. Rev. Ecol. Evol. Syst. 36 : 345-372.',
    zollikofer94: 'Zollikofer C. P. E. (1994). Stepping patterns in ants. I. Influence of speed and curvature. J. Exp. Biol. 192 : 95-106.',
    nguyen14: 'Nguyen V., Lilly B., Castro C. (2014). The exoskeletal structure and tensile loading behavior of an ant neck joint. J. Biomech. 47 : 497-504.',
    wittlinger06: 'Wittlinger M., Wehner R., Wolf H. (2006). The ant odometer: stepping on stilts and stumps. Science 312 : 1965-1967.',
  };

  // ═══════════════ Planches : images et dessin ═══════════════
  const rnd = (g) => { let s = (g * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const IMG = {};
  function charger(src, cb) {
    if (!src || src === 'data:,') return null;
    let e = IMG[src]; if (!e) { e = IMG[src] = { im: new Image(), ok: false, cbs: [] }; e.im.decoding = 'async'; e.im.onload = () => { e.ok = true; e.cbs.splice(0).forEach((f) => f()); }; e.im.onerror = () => { e.im = null; }; e.im.src = src; }
    if (e.ok) return e.im; if (cb) e.cbs.push(cb); return null;
  }
  const IM = () => { try { return IMAGES_FO; } catch (e) { return null; } };
  const lum = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v))); return 'rgb(' + f((n >> 16) * k) + ',' + f(((n >> 8) & 255) * k) + ',' + f((n & 255) * k) + ')'; };
  const TEINTES = { jardin: '#4a3523', prairie: '#58532a', gravier: '#776e5c', tropical: '#2f2c1a', coupe: '#3d2b1b', papier: '#efe3c8' };

  function fond(c, w, h, cle, type, redessiner) {
    const im = IM(); const src = im && im[type] && im[type][cle]; const tei = TEINTES[cle] || TEINTES.jardin;
    c.fillStyle = tei; c.fillRect(0, 0, w, h);
    const i = charger(src, redessiner);
    if (i) { const r = Math.max(w / i.naturalWidth, h / i.naturalHeight); const iw = i.naturalWidth * r, ih = i.naturalHeight * r; c.drawImage(i, (w - iw) / 2, (h - ih) / 2, iw, ih); }
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .2, w / 2, h / 2, Math.max(w, h) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,5,0,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }

  // un objet détouré d'une planche, posé à (x, y) (fractions), de hauteur h (fraction de la hauteur du canevas)
  function objet(c, w, h, pl, idx, x, y, hh, ang, redessiner) {
    const im = IM(); const P = im && im.planches && im.planches[pl]; if (!P) return;
    const o = P.objets[idx]; const i = charger(P.src, redessiner); if (!o || !i || !o.r) return;
    const [sx, sy, sw, sh] = o.r, k = (hh * h) / Math.max(sw, sh) * (sw >= sh ? 1 : 1);
    const dw = sw * k * (sw >= sh ? 1 : 1), dh = sh * k;
    c.save(); c.translate(x * w, y * h); c.rotate(ang || 0);
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = Math.max(3, h * .02); c.shadowOffsetY = Math.max(2, h * .012);
    c.drawImage(i, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh); c.restore();
  }

  // ─── la fourmi, vue de dessus (même anatomie que le moteur : tête, thorax, pétiole, gastre, antennes coudées, trépied) ───
  function fourmi(c, cx, cy, L, ang, col, o) {
    o = o || {}; const [ct, cth, cg, cp, lustre] = col; const ph = o.phase || 0;
    c.save(); c.translate(cx, cy); c.rotate(ang || 0);
    const ombre = c.createRadialGradient(0, L * .05, 0, 0, L * .05, L * .62); ombre.addColorStop(0, 'rgba(0,0,0,.35)'); ombre.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.translate(L * .03, L * .06); c.scale(1.3, .62); c.fillStyle = ombre; c.beginPath(); c.arc(0, 0, L * .62, 0, 6.2832); c.fill(); c.restore();
    c.lineCap = 'round'; c.lineJoin = 'round';
    const pat = [[0.15, 1], [0.07, -1], [-0.01, 1]];
    for (let s = -1; s <= 1; s += 2) pat.forEach(([x, d], i) => {
      const pas = Math.sin(ph + (((i + (s > 0 ? 1 : 0)) % 2) ? Math.PI : 0)) * L * .06;
      const ax = x * L, ay = s * L * .045, kx = ax + (i === 0 ? .08 : i === 1 ? .0 : -.1) * L + pas * .5, ky = s * L * (.20 + i * .02), fx = kx + (i === 0 ? .1 : i === 1 ? .0 : -.14) * L + pas, fy = s * L * (.33 + i * .03);
      c.strokeStyle = lum(cp, .8); c.lineWidth = Math.max(1, L * .028); c.beginPath(); c.moveTo(ax, ay); c.lineTo(kx, ky); c.stroke();
      c.lineWidth = Math.max(.8, L * .02); c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy); c.lineTo(fx + (i === 0 ? .02 : -.01) * L, fy + s * L * .04); c.stroke();
    });
    // antennes coudées
    c.strokeStyle = lum(cp, .75); c.lineWidth = Math.max(.8, L * .022);
    for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.moveTo(L * .33, s * L * .03); c.lineTo(L * .46, s * L * .11); c.lineTo(L * .56, s * L * .06 + s * L * .1 * Math.sin(ph * .5)); c.stroke(); }
    const piece = (x, y, rx, ry, base, k) => {
      const g = c.createRadialGradient(x - rx * .35, y - ry * .5, 0, x, y, Math.max(rx, ry) * 1.1); g.addColorStop(0, lum(base, 1 + lustre * 1.6 * k)); g.addColorStop(.35, lum(base, 1 + lustre * .35 * k)); g.addColorStop(1, lum(base, .55));
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.2832); c.fill();
    };
    // gastre segmenté
    piece(-L * .30, 0, L * .23, L * .145, cg, 1);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = Math.max(.6, L * .008); for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(-L * (.12 + i * .07), 0, L * .01, L * .13 * (1 - i * .08), 0, -1.45, 1.45); c.stroke(); }
    // pétiole
    piece(-L * .075, 0, L * .04, L * .042, cth, .6);
    // thorax (mésosome) avec ou sans épines
    piece(L * .06, 0, L * .165, L * .075, cth, 1);
    if (o.epines) { c.fillStyle = lum(cth, .7); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(L * -.02, s * L * .05); c.lineTo(L * -.07, s * L * .11); c.lineTo(L * .0, s * L * .07); c.fill(); } }
    // tête, mandibules, yeux
    piece(L * .285, 0, L * .095, L * .085, ct, 1);
    c.fillStyle = lum(ct, .6); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(L * .355, s * L * .02); c.lineTo(L * .42, s * L * .055); c.lineTo(L * .38, s * L * .005); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(8,6,4,.9)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(L * .30, s * L * .068, L * .018, L * .024, 0, 0, 6.2832); c.fill(); }
    if (o.jabot) { c.fillStyle = o.jabot; c.globalAlpha = .75; c.beginPath(); c.ellipse(-L * .27, 0, L * .13, L * .08, 0, 0, 6.2832); c.fill(); c.globalAlpha = 1; }
    c.restore();
  }

  function etiquette(c, x, y, t, al, taille) {
    c.save(); let f = taille || 12; const W = c.canvas.width / (c.getTransform().a || 1);
    c.font = 'italic ' + f + 'px "Voyages Serif", Georgia, serif'; while (f > 8 && c.measureText(t).width > W * .92) { f -= .5; c.font = 'italic ' + f + 'px "Voyages Serif", Georgia, serif'; }
    c.textAlign = al || 'left'; const m = c.measureText(t).width; if (al === 'center') x = Math.min(W - m / 2 - 3, Math.max(m / 2 + 3, x));
    c.fillStyle = 'rgba(255,244,220,.92)'; c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 4; c.fillText(t, x, y); c.restore();
  }
  function trait(c, x0, y0, x1, y1, a) { c.save(); c.strokeStyle = 'rgba(255,244,220,' + (a || .7) + ')'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore(); }
  function echelle(c, w, h, mm, L, Lmm) { const px = L * (mm / Lmm); const x0 = w * .06, y = h - h * .07; c.save(); c.strokeStyle = 'rgba(255,244,220,.9)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x0, y - 4); c.lineTo(x0, y + 4); c.moveTo(x0, y); c.lineTo(x0 + px, y); c.moveTo(x0 + px, y - 4); c.lineTo(x0 + px, y + 4); c.stroke(); c.restore(); etiquette(c, x0 + px / 2, y - 8, mm + ' mm', 'center', Math.max(9, h * .045)); }

  const PLANCHES = {
    fourmi(c, w, h, p, re) {
      fond(c, w, h, p.sol, 'sols', re);
      for (const it of p.items || []) objet(c, w, h, it[0], it[1], it[2], it[3], it[4], it[5], re);
      const L = Math.min(w * .62, h * 1.0); fourmi(c, w * .5, h * .5, L, -.28, p.col, { epines: p.epines, phase: 0.6 });
      echelle(c, w, h, p.mm >= 6 ? 5 : p.mm >= 3 ? 2 : 1, L, p.mm);
    },
    piste(c, w, h, p, re) {
      fond(c, w, h, p.sol, 'sols', re); const r = rnd(7);
      const P = (t) => { const x = w * (.14 + .72 * t), y = h * (.62 - .18 * Math.sin(t * 3.1)) - h * .1 * t; return [x, y]; };
      c.save(); c.lineCap = 'round';
      for (let k = 0; k < 3; k++) { c.strokeStyle = 'rgba(255,215,120,' + (.07 + k * .05) + ')'; c.lineWidth = h * (.14 - k * .04); c.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = P(i / 40); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.restore();
      for (let i = 0; i < 9; i++) { const t = .1 + i * .1 + (r() - .5) * .03, [x, y] = P(t), [x2, y2] = P(t + .01); fourmi(c, x, y + (r() - .5) * h * .05, h * .2, Math.atan2(y2 - y, x2 - x) + (i % 2 ? Math.PI : 0), ['#1a1511', '#17120e', '#15110d', '#241c15', .8], { phase: i }); }
      objet(c, w, h, 'nourritures', 3, .88, .26, .2, .3, re); objet(c, w, h, 'nourritures', 0, .9, .31, .05, 0, re);
      c.fillStyle = '#120c07'; c.beginPath(); c.ellipse(w * .1, h * .64, w * .045, h * .05, 0, 0, 6.2832); c.fill();
      etiquette(c, w * .1, h * .8, 'nid', 'center'); etiquette(c, w * .88, h * .5, 'sucre', 'center'); etiquette(c, w * .5, h * .18, 'plus de passages, plus d’odeur', 'center');
    },
    pont(c, w, h, p, re) {
      c.fillStyle = TEINTES.papier; c.fillRect(0, 0, w, h);
      c.save(); c.strokeStyle = 'rgba(58,44,30,.85)'; c.fillStyle = 'rgba(58,44,30,.9)'; c.lineWidth = Math.max(3, h * .03); c.lineCap = 'round';
      const nx = w * .14, ny = h * .5, sx = w * .86, sy = h * .5;
      c.beginPath(); c.moveTo(nx, ny); c.bezierCurveTo(w * .3, h * .08, w * .7, h * .08, sx, sy); c.stroke();                   // branche longue
      c.beginPath(); c.moveTo(nx, ny); c.lineTo(w * .45, h * .65); c.lineTo(w * .55, h * .65); c.lineTo(sx, sy); c.stroke();      // branche courte
      c.fillStyle = '#1a1511'; c.beginPath(); c.arc(nx, ny, h * .07, 0, 6.2832); c.fill(); c.fillStyle = '#c99a3f'; c.beginPath(); c.arc(sx, sy, h * .045, 0, 6.2832); c.fill();
      for (let i = 0; i < 7; i++) fourmi(c, w * (.32 + i * .06), h * (.64) + (i % 2) * 2, h * .11, i % 2 ? Math.PI : 0, ['#6b4a2a', '#684627', '#5a3c21', '#7a5a38', .5], { phase: i });
      for (let i = 0; i < 2; i++) fourmi(c, w * (.38 + i * .2), h * (.145 + .0), h * .11, 0.05, ['#6b4a2a', '#684627', '#5a3c21', '#7a5a38', .5], { phase: i });
      c.restore();
      c.font = 'italic ' + Math.max(10, h * .06) + 'px "Voyages Serif", Georgia, serif'; c.fillStyle = 'rgba(58,44,30,.9)'; c.textAlign = 'center';
      c.fillText('nid', nx, ny + h * .17); c.fillText('sucre', sx, sy + h * .15); c.fillText('branche longue', w * .5, h * .06); c.fillText('branche courte', w * .5, h * .84);
    },
    trophallaxie(c, w, h, p, re) {
      fond(c, w, h, p.sol, 'sols', re); const col = ['#1a1511', '#17120e', '#15110d', '#241c15', .85];
      const L = Math.min(w * .5, h * .95);
      fourmi(c, w * .3, h * .52, L, .12, col, { jabot: 'rgba(255,200,70,.8)', phase: 1 });
      fourmi(c, w * .72, h * .46, L * .9, Math.PI - .1, col, { jabot: 'rgba(255,200,70,.55)', phase: 2 });
      const g = c.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, h * .07); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,190,60,.1)'); c.fillStyle = g; c.beginPath(); c.arc(w * .5, h * .49, h * .06, 0, 6.2832); c.fill();
      etiquette(c, w * .5, h * .2, 'une gouttelette passe d’une bouche à l’autre', 'center');
    },
    nid(c, w, h, p, re) {
      fond(c, w, h, p.coupe, 'coupes', re); const r = rnd(11);
      c.save(); c.fillStyle = 'rgba(14,9,5,.9)'; c.strokeStyle = 'rgba(14,9,5,.9)'; c.lineCap = 'round';
      const ch = [[.5, .3, .09], [.3, .5, .07], [.7, .5, .075], [.45, .72, .1], [.78, .78, .06], [.2, .8, .05]];
      c.lineWidth = h * .035; c.beginPath(); c.moveTo(w * .5, 0); c.lineTo(w * .5, h * .3); c.lineTo(w * .3, h * .5); c.moveTo(w * .5, h * .3); c.lineTo(w * .7, h * .5); c.lineTo(w * .45, h * .72); c.lineTo(w * .78, h * .78); c.moveTo(w * .3, h * .5); c.lineTo(w * .2, h * .8); c.stroke();
      for (const [x, y, rr] of ch) { c.beginPath(); c.ellipse(w * x, h * y, rr * h * 1.1, rr * h * .7, 0, 0, 6.2832); c.fill(); }
      c.restore();
      for (let i = 0; i < 14; i++) { const [x, y, rr] = ch[i % ch.length]; fourmi(c, w * x + (r() - .5) * rr * h * 1.2, h * y + (r() - .5) * rr * h * .6, h * .09, r() * 6.28, ['#d8cdb8', '#d1c5ad', '#c9bba0', '#e0d6c2', .9], { phase: i }); }
      etiquette(c, w * .5, h * .12, 'entrée', 'left'); etiquette(c, w * .5, h * .94, 'chambres, galeries, déblais', 'center');
    },
    couvain(c, w, h, p, re) {
      c.fillStyle = '#3c2a1b'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .6); g.addColorStop(0, '#5a4128'); g.addColorStop(1, '#2a1b10'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const sel = [[0, .15, .3, .26, 'œufs'], [6, .38, .32, .3, 'larve'], [8, .62, .32, .3, 'cocon'], [14, .85, .32, .26, 'nymphe'], [12, .5, .72, .36, 'cocon de reine']];
      for (const [i, x, y, hh, nom] of sel) { objet(c, w, h, 'couvain', i, x, y, hh, 0, re); etiquette(c, x * w, (y + hh * .7) * h, nom, 'center', Math.max(9, h * .055)); }
    },
    pucerons(c, w, h, p, re) {
      fond(c, w, h, p.sol, 'sols', re);
      objet(c, w, h, 'petits', 2, .66, .42, .38, .35, re); objet(c, w, h, 'petits', 4, .84, .6, .3, -.2, re); objet(c, w, h, 'petits', 1, .78, .22, .26, .9, re);
      fourmi(c, w * .3, h * .5, Math.min(w * .5, h * .95), -.12, ['#1a1511', '#17120e', '#15110d', '#241c15', .85], { phase: 3 });
      etiquette(c, w * .5, h * .94, 'le miellat contre la protection', 'center');
    },
    jardin(c, w, h, p, re) {
      c.fillStyle = '#2b2118'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .6); g.addColorStop(0, '#4a3a28'); g.addColorStop(1, '#17110b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const sel = [[0, .12, .26, .16], [2, .28, .22, .17], [5, .44, .28, .14], [9, .6, .22, .14], [12, .5, .66, .36], [15, .82, .68, .22], [18, .15, .74, .22], [19, .84, .25, .22]];
      for (const [i, x, y, hh] of sel) objet(c, w, h, 'jardin', i, x, y, hh, (i % 3 - 1) * .3, re);
      etiquette(c, w * .5, h * .95, 'feuilles découpées, pulpe, champignon cultivé', 'center');
    },
    raid(c, w, h, p, re) {
      fond(c, w, h, p.sol, 'sols', re); const r = rnd(5), col = ['#8a2b17', '#7c2514', '#6e2010', '#9a3a22', .55];
      for (let i = 0; i < 26; i++) { const lane = i % 3, t = r(); const x = w * (.08 + .84 * t), y = h * (.28 + lane * .22) + (r() - .5) * h * .05; fourmi(c, x, y, h * .12, lane === 1 ? Math.PI : 0, col, { phase: i }); }
      etiquette(c, w * .5, h * .12, 'deux couloirs vers l’avant, un vers le bivouac', 'center'); etiquette(c, w * .9, h * .24, '→', 'center', 18); etiquette(c, w * .1, h * .52, '←', 'center', 18);
    },
    rencontre(c, w, h, p, re) {
      fond(c, w, h, p.sol, 'sols', re); const L = Math.min(w * .46, h * .9);
      fourmi(c, w * .27, h * .5, L, .05, ['#1a1511', '#17120e', '#15110d', '#241c15', .85], { phase: 1 });
      fourmi(c, w * .73, h * .5, L * .95, Math.PI - .05, ['#a8481e', '#a14319', '#8f3a14', '#b9602f', .7], { phase: 2, epines: true });
      etiquette(c, w * .5, h * .18, 'du bout des antennes', 'center');
    },
    anatomie(c, w, h, p, re) {
      const im = IM(), g = im && im.gravure, i = charger(g, re);
      c.fillStyle = TEINTES.papier; c.fillRect(0, 0, w, h);
      if (i) { const r = Math.max(w / i.naturalWidth, h / i.naturalHeight); c.drawImage(i, (w - i.naturalWidth * r) / 2, (h - i.naturalHeight * r) / 2, i.naturalWidth * r, i.naturalHeight * r); return; }
      const L = Math.min(w * .6, h * 1.05); const cx = w * .5, cy = h * .52;
      c.fillStyle = '#efe3c8'; c.fillRect(0, 0, w, h);
      fourmi(c, cx, cy, L, 0, ['#2a211a', '#241c15', '#1f1812', '#3a2f25', .8], { phase: .4 });
      const lab = [['gastre', -.3, -.14, -.32, -.34], ['thorax', .06, -.08, .07, -.34], ['antenne', .5, -.10, .53, -.3], ['pétiole', -.075, .04, -.18, .33], ['patte', .14, .2, .06, .35], ['tête', .285, .09, .3, .27], ['mandibules', .4, .03, .5, .33]];
      if (w < 260) return;
      c.font = 'italic ' + Math.max(10, h * .06) + 'px "Voyages Serif", Georgia, serif'; c.fillStyle = 'rgba(58,44,30,.95)'; c.textAlign = 'center';
      for (const [t, ax, ay, bx, by] of lab) { c.strokeStyle = 'rgba(58,44,30,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx + ax * L, cy + ay * L); c.lineTo(cx + bx * L, cy + by * L); c.stroke(); c.fillText(t, cx + bx * L, cy + by * L + (by < 0 ? -4 : 12)); }
    },
  };

  const TOUTES = [...ESP.map((f) => Object.assign({ type: 'espece' }, f)), ...NOT.map((f) => Object.assign({ type: 'notion' }, f))];
  const PAR_ID = Object.fromEntries(TOUTES.map((f) => [f.id, f]));

  function planche(f, cv, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const c = cv.getContext('2d'); const p = f.planche; if (!p) return;
    const dessiner = () => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round'; const fn = PLANCHES[p.k]; if (fn) try { fn(c, w, h, p, redessiner); } catch (e) { console.warn('[fiches] planche', f.id, e); } };
    let t = 0; const redessiner = () => { cancelAnimationFrame(t); t = requestAnimationFrame(dessiner); };
    dessiner();
  }

  // ═══════════════ L'atlas ═══════════════
  const FILTRES = ['Tout', 'Espèces', 'Notions', 'À voir chez toi', 'Europe', 'Tropiques', 'Les pistes', 'La vie du nid', 'Les rencontres', 'Le corps'];
  let filtre = 'Tout', requete = '';
  const propre = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  function correspond(f) {
    if (filtre === 'Espèces' && f.type !== 'espece') return false;
    if (filtre === 'Notions' && f.type !== 'notion') return false;
    if (filtre === 'À voir chez toi' && !f.chez) return false;
    if (!['Tout', 'Espèces', 'Notions', 'À voir chez toi'].includes(filtre) && f.groupe !== filtre) return false;
    return !requete || propre(f.nom + ' ' + (f.latin || '') + ' ' + (f.famille || '') + ' ' + f.texte).includes(propre(requete));
  }
  function panneau(titre, html, cle) {
    if (FOU.IF && FOU.IF.panneau) return FOU.IF.panneau(titre, html, cle);
    let p = document.getElementById('fo-fiches-repli'); if (!p) { p = document.createElement('div'); p.id = 'fo-fiches-repli'; p.className = 'fo-feuille ouverte'; document.body.append(p); }
    p.innerHTML = '<div class="fo-feuille-tete"><h2>' + esc(titre) + '</h2></div><div class="fo-feuille-corps">' + html + '</div>'; return p.querySelector('.fo-feuille-corps');
  }
  function atlas(f0) {
    if (f0) filtre = f0;
    const corps = panneau('Atlas des fourmis', '<input id="fo-cherche" type="search" aria-label="Rechercher une fiche" placeholder="Nom, latin, mot…"><div class="fo-onglets" id="fo-filtres" role="tablist"></div><small class="fo-compte" id="fo-compte"></small><div class="fo-grille" id="fo-resultats"></div>', 'atlas');
    if (!corps) return;
    const $ = (id) => corps.querySelector('#' + id);
    const cherche = $('fo-cherche'); cherche.value = requete;
    const liste = () => {
      const r = TOUTES.filter(correspond); $('fo-compte').textContent = r.length + (r.length > 1 ? ' fiches' : ' fiche');
      const g = $('fo-resultats'); g.innerHTML = '';
      for (const f of r) {
        const b = document.createElement('button'); b.className = 'fo-carte ' + f.type; b.dataset.id = f.id;
        b.innerHTML = '<canvas aria-hidden="true"></canvas><span><b>' + esc(f.nom) + '</b><small>' + esc(f.type === 'espece' ? f.latin : f.groupe) + '</small></span>' + (f.preuve !== 'doc' ? '<i class="fo-preuve ' + f.preuve + '">' + PREUVE[f.preuve].nom + '</i>' : '');
        b.onclick = () => fiche(f.id); g.append(b);
        requestAnimationFrame(() => planche(f, b.querySelector('canvas'), 96, 72));
      }
    };
    const fl = $('fo-filtres'); fl.innerHTML = '';
    for (const n of FILTRES) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('role', 'tab'); b.className = n === filtre ? 'on' : ''; b.setAttribute('aria-selected', n === filtre); b.onclick = () => { filtre = n; fl.querySelectorAll('button').forEach((x) => { x.className = x === b ? 'on' : ''; x.setAttribute('aria-selected', x === b); }); liste(); }; fl.append(b); }
    cherche.oninput = (e) => { requete = e.target.value; liste(); }; liste();
  }
  const blocRefs = (refs) => (!refs || !refs.length ? '' : '<details class="fo-refs"><summary>Références</summary><ol>' + refs.map((k) => '<li>' + esc(REFS[k] || k) + '</li>').join('') + '</ol></details>');
  function fiche(id) {
    const f = PAR_ID[id]; if (!f) return atlas();
    const sc = f.scene, dispo = sc && FOU.IF && FOU.IF.sceneDisponible ? FOU.IF.sceneDisponible(sc) : !!sc;
    const meta = f.type === 'espece'
      ? '<p class="fo-latin"><i>' + esc(f.latin) + '</i> · ' + esc(f.famille) + '</p><dl class="fo-meta"><dt>Taille</dt><dd>' + esc(f.taille) + '</dd><dt>Où, quand</dt><dd>' + esc(f.ou) + '</dd></dl>'
      : '<p class="fo-latin">' + esc(f.groupe) + '</p>';
    const corps = panneau(f.nom,
      '<div class="fo-planche"><canvas id="fo-planche" aria-label="Planche : ' + esc(f.nom) + '" role="img"></canvas></div>' + meta +
      '<span class="fo-preuve ' + f.preuve + '" title="' + esc(PREUVE[f.preuve].texte) + '">' + PREUVE[f.preuve].nom + '</span>' +
      '<p class="fo-texte">' + esc(f.texte) + '</p>' +
      (f.plus ? '<details class="fo-plus"><summary>En savoir plus</summary><p>' + esc(f.plus) + '</p></details>' : '') +
      blocRefs(f.refs) +
      '<div class="fo-actions">' + (dispo ? '<button class="fo-cta" id="fo-voir">' + (f.type === 'espece' ? 'La voir à l’œuvre' : 'Voir dans la scène') + '</button>' : '') + '<button id="fo-retour-atlas">Retour à l’atlas</button></div>', 'fiche');
    if (!corps) return;
    const q = (s) => corps.querySelector(s), cv = q('#fo-planche'), box = cv.parentElement, w = Math.min(560, box.clientWidth || 340);
    planche(f, cv, w, Math.round(w * .62));
    if (q('#fo-voir')) q('#fo-voir').onclick = () => { if (FOU.IF && FOU.IF.ouvrirScene) FOU.IF.ouvrirScene(sc); };
    q('#fo-retour-atlas').onclick = () => atlas();
  }

  FOU.fiches = {
    atlas, fiche, planche, liste: TOUTES, especes: ESP, notions: NOT, refs: REFS, preuves: PREUVE, planches: PLANCHES, fourmi,
    parId: (id) => PAR_ID[id] || null,
    deScene: (sc) => ESP.find((f) => f.scene === sc) || NOT.find((f) => f.scene === sc) || null,
    deEspece: (id) => PAR_ID[id] || null,
  };
})(window.FOU = window.FOU || {});
