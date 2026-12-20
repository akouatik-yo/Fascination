/* Ruche — récit et données. Contrat : CONTRAT.md (référence commune avec le moteur).
   Données seulement, aucune fonction. Les coûts sont indicatifs : le moteur les cale dans sa propre table RU_EQUILIBRE.
   Le joueur est « la ruche » : tutoiement, accords au féminin quand il en faut. */
window.RU_RECIT = {
  version: 1,

  ecrans: {
    ouverture: { titre: "RUCHE", accroche: "Tout commence par une fleur. Le reste est une question de calendrier.", bouton: "Éclore" },
    fin: { accroche: "Tout recommence par une fleur. Le calendrier, cette fois, est neuf.", bouton: "Le printemps suivant" },
    printemps: { accroche: "Une fleur, une abeille. Quelqu’un, quelque part, se souvient de la dernière fois.", bouton: "Éclore" }
  },

  interface: {
    compteurs: { nectar: "Nectar", miel: "Miel", cire: "Cire", distance: "Distance", froid: "Froid" },
    etat: { ouvrieres: "ouvrières", fauxBourdons: "faux-bourdons", reine: "reine", garde: "garde", jour: "Jour" },
    onglets: { ruche: "Ruche", fleurs: "Fleurs", heritages: "Héritages" },
    boutons: { journal: "Journal", carnet: "Carnet des fins", reglages: "Réglages", son: "Son", exporter: "Exporter la partie", importer: "Importer une partie",
               nouvelle: "Nouvelle partie", confirmerNouvelle: "Recommencer au jour 1 ? Les héritages restent ; le reste, non.", fermer: "Fermer", acheter: "Acheter", signer: "Signer" },
    clic: { butiner: "Butiner", sortie: "Sortir", frisson: "Frissonner", voler: "Voler", ventiler: "Ventiler", attente: "" },
    carnetVide: "Une case pliée, encore fermée.",
    heritagesVide: "Rien encore. Les héritages se gagnent à la fin, comme partout.",
    exportOk: "Partie exportée. Garde-la au sec.",
    importOk: "Partie importée. On reprend où tu en étais, sans poser de questions.",
    importRate: "Ce texte n’est pas une partie de Ruche. Ou alors elle a beaucoup souffert."
  },

  pools: {
    naissance: [
      "Première ouvrière née : vingt et un jours d’enfance, six semaines de carrière, pas de retraite. Elle a l’air ravie, c’est ce qu’on appelle la culture d’entreprise.",
      "{n} naissances aujourd’hui. Aucune ne sait encore qu’elle fera le ménage, puis la nourrice, puis le guet, puis les champs, puis rien.",
      "Les nouvelles commencent par nettoyer la cellule où elles sont nées. C’est la seule formation qu’on donne, et elle tient en une ligne.",
      "Une ouvrière est née avec une aile froissée. Elle fera le ménage toute sa vie ; ici, il n’y a pas de petits métiers, seulement des vies courtes.",
      "La reine pond deux mille œufs par jour, sans congé maternité. Elle ne comprend pas qu’on en fasse une histoire.",
      "Chaque larve reçoit des centaines de visites de nourrices avant d’être operculée. Personne ne rendra jamais visite aux nourrices."
    ],
    mort: [
      { t: "Une butineuse est morte au champ à trente-quatre jours. Renouvellement du personnel effectué avec succès.", actes: [1] },
      { t: "Trois départs ce matin, sans préavis ni pot. La direction rappelle que les ailes sont fournies, pas remplacées.", actes: [1] },
      { t: "{n} ouvrières décédées cette semaine. Les nettoyeuses les sortent avant le déjeuner : on est une entreprise propre.", actes: [1] },
      { t: "Une ouvrière s’est arrêtée de voler au-dessus du trèfle, simplement. Elle avait parcouru l’équivalent d’un Paris-Marseille, sans péage et sans personne à l’arrivée.", actes: [1] },
      { t: "Une gardienne a piqué un humain trop curieux et laissé son dard dans sa peau. C’est un départ définitif, sans indemnité.", actes: [1] },
      { t: "Une butineuse n’est pas rentrée : une araignée-crabe blanche l’attendait dans une marguerite. Le monde du travail est plein de gens souriants qui vous veulent du mal.", actes: [1] },
      { t: "Une ouvrière est morte d’usure, les ailes en dentelle. On parlera d’une carrière bien remplie, faute de mieux.", actes: [1] },
      { t: "Fin de mission pour {n} butineuses. Le poste est déjà repourvu ; il l’était avant qu’elles partent.", actes: [1] },
      { t: "Une butineuse s’est trompée d’entrée et vit désormais au Verger. Officiellement, c’est une mutation.", actes: [1] },
      { t: "Une jeune ouvrière est morte à l’intérieur, de rien de précis. Les nettoyeuses la sortent sans commentaire ; ne pas commenter fait partie du poste.", actes: [1] },
      { t: "Le soleil dit avril, le pommier ne dit rien. Trente butineuses sont allées vérifier ; vingt sont revenues.", actes: [2] },
      { t: "{n} ouvrières sorties par un jour doux, rattrapées par le froid du soir. Elles sont tombées en vue de l’entrée ; à quelques centimètres près, c’était une belle journée.", actes: [2] },
      { t: "Les abeilles d’hiver devaient vivre six mois. Elles sortent comme en été, alors elles meurent comme en été.", actes: [2] },
      { t: "Décès en série au bord de la grappe. On se relaie au froid, et certaines ne reviennent pas au chaud : c’est le principe du relais.", actes: [2] },
      { t: "{n} disparues cette semaine. On ne dit plus « mortes », on dit « parties voir » : c’est plus doux, et moins faux qu’on croit.", actes: [2] },
      { t: "Une butineuse est rentrée avec du pollen de noisetier en décembre et elle est morte sur la planche d’envol. On garde le pollen, et l’idée qu’elle était contente.", actes: [2] },
      { t: "Mortalité en hausse, moral en baisse, blagues en hausse. Les ressources humaines parlent d’équilibre.", actes: [2] },
      { t: "Une ouvrière a pris un faux printemps pour le vrai. Elle n’en avait jamais vu de vrai ; personne ne lui en veut.", actes: [2] },
      { t: "Renouvellement du personnel impossible : la reine ne pond plus assez. On appelle ça un gel des embauches, et c’est le seul gel de la saison.", actes: [2] },
      { t: "Les nettoyeuses emportent les mortes en vol, le plus loin qu’elles peuvent. Plus personne ne trouve ça triste, et c’est ça qui est triste.", actes: [2] },
      { t: "On a perdu {n} des nôtres au-dessus des toits. On ne s’arrête pas : c’est le genre de deuil qui se fait en vol.", actes: [3], si: { drapeau: ["voie", "partir"] } },
      { t: "Une ouvrière s’est posée sur un rétroviseur et n’a plus redécollé. Dans le miroir, on voyait tout ce qu’on laissait derrière ; elle a dû trouver que ça suffisait.", actes: [3], si: { drapeau: ["voie", "partir"] } },
      { t: "Trois ventileuses mortes à leur poste, ailes encore tendues. Elles ont fabriqué une heure de froid de plus : c’est la seule unité qu’on compte, maintenant.", actes: [3], si: { drapeau: ["voie", "rester"] } },
      { t: "Les dernières abeilles d’hiver s’éteignent une à une. Elles ont tenu deux fois plus longtemps que prévu ; personne ne leur avait dit que c’était possible.", actes: [3] },
      { t: "{n} départs aujourd’hui. On a cessé d’écrire « avec succès » ; on écrit le nombre, ça suffit.", actes: [3] }
    ],
    burnout: [
      "Tu cliques vite, les ouvrières meurent vite ; le service juridique tient à préciser qu’il n’y a aucun rapport.",
      "Cadence relevée. Les butineuses usent leurs ailes deux fois plus vite, mais le tableau de bord est magnifique.",
      "Une butineuse est morte en vol à sa sixième sortie de la matinée. Ton index va bien, merci.",
      "Burn-out collectif au rayon trois. La direction propose un stage de gestion du stress, à suivre entre deux sorties.",
      "Les ouvrières ne meurent pas de vieillesse, elles meurent d’usure. Maintenant, tu le sais.",
      "Productivité record, effectifs en baisse. Un consultant appellerait ça une optimisation ; une ouvrière n’appellerait rien, elle n’a plus d’ailes."
    ],
    frelonRepousse: [
      "Frelon repoussé. Les gardiennes ne disent rien ; elles ont la modestie des gens qui viennent de faire cuire quelqu’un.",
      "Trois cents gardiennes ont enveloppé un frelon en vibrant. On ne te donnera pas la recette, mais elle se termine à quarante-six degrés.",
      "Le piège a encore fait une victime. L’humain compte les corps et sourit : enfin quelqu’un qui aime les chiffres autant que nous.",
      "Un frelon est reparti bredouille. Il reviendra : ils reviennent toujours, comme les relances d’un fournisseur."
    ],
    frelonDegats: [
      "Un frelon a cueilli {n} butineuses au retour du champ, une par une, comme on cueille des cerises.",
      "Les butineuses n’osent plus sortir : un frelon fait le guet à l’entrée. Ça s’appelle la paralysie de butinage, et c’est exactement aussi agréable que ça en a l’air.",
      "Le frelon est revenu avec des collègues. Ils ne butinent pas non plus, mais eux ont un business plan."
    ],
    nouvelles: [
      { t: "Nouvelles du Verger : la ruche 4 bat son record de miel de tilleul. On lui souhaite une longue et heureuse glycémie.", voix: "nouvelles" },
      { t: "Nouvelles du Talus : leur reine n’est pas rentrée de son vol nuptial. Elles en élèvent une autre, sans communiqué de presse.", voix: "nouvelles" },
      { t: "Nouvelles de l’École : un enfant a ouvert le toit pour voir. Trois piqûres, une vocation ; on ne sait pas encore laquelle des deux restera.", voix: "nouvelles" },
      { t: "Nouvelles du Lavoir : la moitié de la ruche a essaimé sur une voiture rouge. Le propriétaire a appelé les pompiers, qui ont appelé un apiculteur, qui a appelé ça une aubaine.", voix: "nouvelles" },
      { t: "Nouvelles du Cimetière : calme plat, comme d’habitude. Leur miel de lierre est excellent, et on évite de demander pourquoi.", voix: "nouvelles" },
      { t: "Nouvelles du Garage : quelqu’un a peint leur ruche en bleu. Elles trouvent ça très joli ; les abeilles voient très bien le bleu, ce n’est pas de la politesse.", voix: "nouvelles" },
      { t: "Nouvelles du Verger : une ouvrière y aurait vécu soixante jours en plein été. Les mâles parlent d’une légende, la direction d’un manque de productivité.", voix: "nouvelles" },
      { t: "Nouvelles du Vieux Chêne : l’ancienne reine va bien, pond beaucoup et critique ta gestion. Elle a gardé tous ses réflexes.", voix: "nouvelles", si: { vu: "a1-essaimage" } },
      { t: "Nouvelles de l’École : les enfants ont planté des tournesols. Très beaux, très hauts, très peu de nectar ; on ne leur dira rien, ils ont fait de leur mieux.", voix: "nouvelles" },
      { t: "Nouvelles du Talus : une ouvrière y a été surprise sur une fleur en plastique. On l’a mutée au ménage, c’est plus sûr.", voix: "nouvelles" },
      { t: "Nouvelles du Lavoir : leur apiculteur leur parle tous les matins. Elles ne comprennent rien, mais elles trouvent ça très gentil.", voix: "nouvelles" },
      { t: "Nouvelles du Garage : trois essaimages dans l’été. Il ne reste plus grand monde, mais ils sont très fiers.", voix: "nouvelles" },
      { t: "Nouvelles du Verger : les pommiers ont fleuri en ordre dispersé cette année. On dit que c’est l’âge ; les pommiers ne disent rien.", voix: "nouvelles" },
      { t: "Nouvelles du Cimetière : quelqu’un y a déposé des chrysanthèmes en plastique. Le Cimetière a déposé une réclamation.", voix: "nouvelles" }
    ],
    ambiance1: [
      "Rappel de la direction : la ruche est une famille. Soixante mille sœurs, une mère, et des frères qu’on met dehors en septembre, mais une famille.",
      "Entretien annuel des ouvrières : elles n’ont pas d’année. On l’a remplacé par un entretien de six semaines, posthume dans la plupart des cas.",
      "Le bureau partagé existe depuis toujours chez nous : personne n’a de bureau, tout le monde a une alvéole, et l’alvéole sert de berceau, de cellier et de couchette.",
      "Les ouvrières changent de poste tous les quelques jours : ménage, nourrice, maçonne, gardienne, butineuse. On appelle ça la mobilité interne ; elles appellent ça vieillir.",
      "Note de service : il est interdit de mourir à l’intérieur. Celles qui le font quand même seront sorties à leurs frais.",
      "Une butineuse a pris une pause de quatre minutes sur une feuille. Elle a été vue, notée, et pardonnée : elle mourra jeudi, ça compense.",
      "Séance de cohésion : trente mille ouvrières ventilent en même temps pour sécher le nectar. Aucune n’a demandé, toutes y sont, c’est ça l’esprit d’équipe.",
      "Une ouvrière produit dans toute sa vie un douzième de cuillère à café de miel. Elle ne le saura jamais, ce qui lui épargne le calcul de son salaire horaire.",
      "Hexagones, angles à cent vingt degrés, aucune place perdue. Les mathématiciens humains ont mis deux mille ans à prouver que c’était optimal ; nous, sans tableau.",
      "La reine ne dirige rien : elle pond, et tout le monde fait semblant qu’elle commande. Comme dans beaucoup d’organisations.",
      "Les ouvrières se nourrissent de bouche à bouche toute la journée. Le partage de l’information n’a jamais été aussi littéral.",
      { t: "Les faux-bourdons rentrent du rassemblement à dix-sept heures, épuisés de rien. Ils refusent d’en dire plus, et personne n’insiste.", si: { fb: [">", 0] } },
      { t: "Les faux-bourdons se font donner la becquée alors qu’ils savent très bien se servir. Le privilège, c’est d’abord une question de logistique.", si: { fb: [">", 0] } },
      "Il faut visiter environ deux millions de fleurs pour un pot de miel. Personne n’a jamais demandé leur avis aux fleurs.",
      "Le couvain reste à trente-cinq degrés, à un degré près, quoi qu’il arrive dehors. Le service de maintenance le plus fiable du monde, et il n’a pas de numéro de téléphone.",
      "Les butineuses rentrent, vident leur jabot, repartent. Personne ne leur a jamais parlé de sens au travail ; c’est peut-être pour ça qu’elles en trouvent.",
      "La direction a lancé une enquête de satisfaction. Les répondantes sont mortes avant les résultats, ce qui garantit un excellent anonymat.",
      "Une ouvrière a demandé un jour de congé. On lui a expliqué qu’elle en avait trente-cinq en tout, et qu’elle était en train d’en utiliser un.",
      "Une butineuse ne visite qu’une espèce de fleur par sortie, par principe. Les humains appellent ça la fidélité florale ; nous, la spécialisation.",
      "Soixante mille personnes ici et pas une seule réunion. C’est probablement pour ça que tout fonctionne.",
      "L’odeur de la reine dit à tout le monde que tout va bien. La communication de crise, ramenée à un parfum.",
      "Les nourrices décident seules qui sera reine : une larve, un peu plus de gelée, et voilà. La méritocratie, version cantine.",
      "Une butineuse fait jusqu’à dix sorties par jour. Si elle avait une montre connectée, la montre aurait démissionné.",
      "Une butineuse rapporte presque la moitié de son poids en nectar à chaque voyage. Imagine rentrer du travail avec un collègue sur le dos, dix fois par jour.",
      "Les ouvrières dorment par petits bouts, antennes tombantes, quelques minutes à la fois. Le repos, version open space.",
      "Que la force soit avec toi, disent les humains. Ici, on se contente d’un vent de dos.",
      "Les gardiennes reconnaissent chaque habitante à son odeur : pas de badge, pas de portique, aucune fraude. Les humains devraient prendre des notes.",
      "Le couvain au centre, le pollen autour, le miel au-dessus. Le meilleur aménagement de bureaux du monde, sans cabinet d’architectes.",
      "Certains jours, les vieilles s’usent plus vite que les jeunes ne naissent. Les ressources humaines appellent ça une période de tension ; elles appellent ça mardi.",
      "Une éclaireuse a trouvé un champ de colza à quatre kilomètres et un rond-point fleuri à cent mètres. Devine lequel la direction a vanté dans le bilan.",
      "Les humains disent « travailler comme une abeille ». Ils ne disent jamais « mourir comme une abeille » ; c’est pourtant le même contrat."
    ],
    ambiance2: [
      { t: "« Ô temps, suspends ton vol », suppliait un poète. Exaucé : ça s’appelle janvier, et ça dure depuis des mois.", si: { jour: [">=", 330] } },
      "Les plus jeunes croient que l’hiver est une saison tiède et grise qui ne finit pas. On n’a pas le cœur de les détromper, ni les preuves.",
      "La reine des neiges n’est pas venue cette année. Quelqu’un a dû lui conseiller de lâcher prise.",
      { t: "Les ouvrières se racontent des blagues sur la mort pendant le service. La direction laisse faire : ça coûte moins cher qu’une cellule d’écoute.", jeu: 1 },
      "Blague du jour au rayon : « Combien faut-il d’abeilles pour changer une saison ? » Personne ne connaît la fin, c’est pour ça qu’elle fait rire.",
      "La grappe se forme, se défait, se reforme : trop chaud pour dormir, trop froid pour vivre. La grappe appelle ça une insomnie.",
      "Réunion de crise : on a voté pour qu’il fasse froid. Vote unanime, et parfaitement inutile, comme beaucoup de votes unanimes.",
      "Les réserves fondent. La direction parle de « trajectoire maîtrisée », ce qui veut dire qu’on voit très bien le mur.",
      "Pour remonter le moral, la direction a renommé l’hiver « saison de transformation ». Le moral a pris note.",
      "Les ouvrières ont inventé un jeu : deviner chaque matin quelle saison il fait. Personne ne gagne jamais, tout le monde joue.",
      "Les saisons ne sont pas parties : elles se sont mélangées, comme des chaussettes au fond d’un tiroir. On en trouve toujours une, jamais la bonne.",
      "Une ouvrière demande à quoi ressemble la neige. Les plus vieilles ont six mois : elles n’en savent rien non plus.",
      "Le Titanic avait son orchestre. Nous, on a les ventileuses, qui battent la mesure à l’entrée en attendant de voir.",
      "Le thermomètre et le calendrier ne se parlent plus. Comme dans un vieux couple, c’est le reste de la maison qui trinque.",
      "Les abeilles d’hiver dorment mal. Elles rêvent de froid, paraît-il, comme d’autres rêvent de vacances.",
      { t: "Le printemps devait arriver au jour 361 ; on est au jour {jour}, et il a dû prendre un autre chemin.", si: { jour: [">=", 380] } },
      "Une butineuse jure avoir vu de la neige, au loin, sur une montagne. On l’écoute comme une grand-mère qui parle d’un temps où les étés finissaient.",
      "Retour vers le futur, version jardin : les fleurs de mars en janvier, celles de janvier jamais, et personne pour régler la machine.",
      "Pas de froid, donc pas de vrai repos : la grappe ne s’endort jamais et brûle ses réserves à rester éveillée. La faillite lente, version thermique.",
      "Koh-Lanta, saison longue : un pot de miel pour vingt mille. Personne n’est éliminé, tout le monde maigrit.",
      "Les jours raccourcissent puis rallongent, comme d’habitude : le soleil, au moins, fait son travail. C’est le reste qui ne suit plus.",
      "On ne parle plus du temps qu’il fait, ça ne sert à rien. On parle du temps qu’il faisait, ça console.",
      "La direction a commandé une étude sur l’hiver. Conclusion : il manque l’hiver.",
      "Les ouvrières nées cet automne n’ont jamais vu une fleur. Elles en parlent comme d’une légende urbaine, avec des pétales.",
      "Le lierre a refleuri, sans conviction. On l’applaudit quand même ; on applaudit tout ce qui essaie.",
      "Une ouvrière a demandé si c’était bientôt fini. Personne n’a su si elle parlait de l’hiver ou du reste.",
      { t: "Les mâles reviennent du rassemblement de plus en plus tôt, et de plus en plus silencieux. Même eux n’ont plus grand-chose à raconter.", si: { drapeau: ["fauxBourdons", "gardes"] } },
      "Hakuna matata, chantait un phacochère. Il n’avait pas de réserves à surveiller."
    ],
    ambiance3t: [
      "La nuée avance d’un toit à l’autre. Les panneaux solaires chauffent encore, très efficaces, pour personne.",
      "Un rond-point fleuri, oublié : des bégonias redevenus sauvages, et pas une goutte de nectar. Même abandonnés, ils gardent leurs principes.",
      "On dort dans une boîte aux lettres pleine de lettres que personne n’a ouvertes. On n’est pas curieuses, on est épuisées.",
      "Une éolienne tourne toute seule au-dessus d’un champ vide. Elle produit pour personne, avec une conscience professionnelle qui force le respect.",
      "Une voiture garée, vitre ouverte, un petit sapin parfumé au rétroviseur. Les éclaireuses l’inspectent deux fois : il sent la forêt, mais il ment.",
      "Le vent tourne au nord. Pour la première fois depuis longtemps, l’air sent quelque chose qui ressemble à une saison.",
      "Un supermarché vide, portes ouvertes. Au rayon fleurs, des bouquets séchés sous plastique, très beaux, sans un gramme de nectar.",
      "Des feux tricolores clignotent encore à un carrefour désert. Orange, orange, orange : même eux hésitent.",
      "On passe au-dessus d’un stade. Les gradins sont pleins d’herbe, l’herbe est pleine de fleurs : c’est le seul match qu’on ait jamais gagné.",
      "Une grande roue immobile au-dessus d’une fête foraine vide. Les éclaireuses font un tour par principe ; il faut bien que quelqu’un s’amuse.",
      "Les jours rallongent au fil des étapes. Pour la première fois, le soleil et les fleurs ont l’air de lire le même calendrier.",
      "Une église au toit crevé, pleine de ronces en fleur. Ce n’est pas un miracle, c’est du nectar ; on le prend quand même comme un signe.",
      "Une station-service abandonnée, pompes muettes, auvent intact. Les éclaireuses font le plein de rien et repartent.",
      "Au-dessus d’un champ de maïs jamais récolté, les tiges sèches cliquettent au vent. Le seul applaudissement du voyage, et il n’est pour personne.",
      "Une jardinerie, porte ouverte, pleine de géraniums redevenus sauvages. Plus de caisse, plus de vendeur : les soldes ont fini par gagner.",
      "On longe une rivière où des canards font comme si rien n’avait changé. Ils ont raison : pour eux, pas grand-chose.",
      "Une enseigne s’allume encore la nuit, sur batterie solaire : « Ouvert 24 h sur 24 ». Le mensonge le plus sincère de la ville.",
      "Dans un parking, une voiture a gardé sa radio allumée jusqu’à la fin de sa batterie. On a entendu la fin d’une chanson d’amour, puis rien ; évidemment.",
      "Les toits-terrasses sont devenus des prairies. Les humains avaient prévu des toits végétalisés ; ils ont juste un peu exagéré le délai.",
      "La nuée traverse un péage aux barrières levées. Pour la première fois de l’histoire, quelqu’un passe sans payer et personne ne court derrière.",
      "Les dernières abeilles d’hiver volent plus lentement chaque jour. On cale l’allure sur la plus lente : c’est moins rapide, et personne ne tombe.",
      "Une affiche déchirée vante des vacances au soleil. Le soleil, on l’a ; ce sont les vacances qui manquent.",
      "Une nuit dans une cabine téléphonique, la dernière du pays sans doute. Personne n’a appelé ; c’était reposant."
    ],
    ambiance3s: [
      "Dans la Chambre froide, on parle bas, comme à l’église. Ce n’est pas du respect : il fait enfin assez frais pour économiser son souffle.",
      "Le bourdon sous la ruche ronfle. On lui pardonne : c’est le seul habitant du jardin qui dort comme si tout allait bien.",
      "La maison vide se couvre de mousse, tuile après tuile. Elle a enfin le temps.",
      "Les ventileuses fabriquent un hiver qu’elles n’ont jamais vu, de mémoire, à partir de ce qu’on leur en a raconté.",
      "Une goutte d’eau sur le rayon, des ailes qui battent, un degré de moins. On appelait ça de l’artisanat ; maintenant, ça s’appelle tenir.",
      "Le jardin repousse sans personne : orties, ronces, chardons. Le désordre a beaucoup de nectar ; la pelouse en avait très peu.",
      "La souris du coin du bas a fait des petits. On n’a rien dit à la direction : il y a des naissances qu’on garde pour soi.",
      "La boîte aux lettres de l’apiculteur déborde de publicités pour des climatiseurs. Personne ne les lira ; on les trouve quand même très drôles.",
      { t: "Le Vieux compte à voix basse dans un coin de la Chambre froide. Il ne ventile pas, il ne ventilera jamais ; mais il compte, et ça a l’air de compter.", si: { drapeau: ["vieux", "dedans"] } },
      "Les pommiers du jardin n’ont pas fleuri depuis deux ans. Les ventileuses les regardent par la fenêtre, comme des collègues en arrêt maladie.",
      "Une goutte de rosée, ce matin, sur le rebord de la fenêtre. Ce n’est presque rien, et tout le monde est allé la voir.",
      "La filiale du mur du garage envoie des nouvelles chaque semaine : elles tiennent. C’est la meilleure phrase qu’on ait reçue depuis un an.",
      "Les porteuses d’eau font la navette avec la gouttière toute la journée. Elles n’ont jamais vu la mer ; elles en transportent une, goutte à goutte.",
      "Le compte des heures de froid a gagné trois unités dans la nuit. On fête ça sobrement, en ventilant plus fort.",
      "Une nuit douce a mangé dix heures de froid. Personne n’a rien dit ; on a repris le travail là où la nuit l’avait défait.",
      "Réunion d’équipe dans la Chambre froide. Ordre du jour : le froid ; points divers : le froid.",
      "Le bourdon sous la ruche a demandé s’il pouvait aider. On lui a confié la seule mission à sa mesure : faire du bruit pour que personne ne se sente seul.",
      "La mésange a compris qu’on n’ouvrait plus. Elle vient taper quand même, par habitude, comme un livreur qui n’a pas reçu l’annulation.",
      "Dans la maison vide, une horloge s’est arrêtée à quatre heures dix. Personne ne la remettra à l’heure : on s’occupe déjà d’une saison, c’est assez.",
      "Une porteuse est rentrée avec une goutte presque trop grosse pour elle. Elle l’a déposée, s’est posée à côté et a regardé les autres la boire : la fierté, version abeille.",
      { t: "Le sphinx s’est endormi dans un coin froid, les ailes repliées sur sa tête de mort. On n’a jamais vu une tête de mort aussi paisible.", si: {"etape": [">=", 3]} },
      "Les orties du jardin poussent toutes du côté de la Chambre froide. Une plante n’a pas d’avis, sauf quand elle en a un.",
      "On a calculé : à ce rythme, les mille heures, c’est dans très longtemps. On a arrêté de calculer, et on ventile.",
      "Au rapport ce matin : deux cents battements d’ailes par seconde, deux cents ventileuses, un degré. Le rendement est catastrophique ; le résultat tient.",
      "Le carnet du toit a séché au soleil, pages gondolées, encre pâle. Il dit toujours « RAS » ; c’est rassurant, à sa façon.",
      "Une ventileuse s’est endormie à son poste, ailes encore en mouvement. Le pilote automatique, sans la machine.",
      "La filiale du garage a demandé des nouvelles du froid. On lui a envoyé un chiffre ; elle a répondu par un plus petit, et des félicitations.",
      "Les jeunes nées pendant le Siège n’ont connu que la Chambre froide. Pour elles, l’hiver est un endroit, pas une saison.",
      "Le bourdon a disparu trois jours, puis il est revenu avec une odeur de trèfle. Il ne dira pas où ; on respecte les secrets de ceux qui ronflent.",
      "Un hérisson fait le tour de la ruche chaque nuit, renifle la planche d’envol et repart. On ne sait pas ce qu’il cherche, mais il est ponctuel, et c’est devenu rare.",
      "Le froid fabriqué sent la cire mouillée et la pierre. Les plus vieilles disent que le vrai sentait autre chose ; elles ne savent plus quoi.",
      "Une porteuse est tombée dans la gouttière et en est ressortie seule, trempée, furieuse. On l’a promue : on promeut toutes celles qui reviennent.",
      "La direction voulait un tableau de bord des heures de froid. On a creusé une encoche dans la cire pour chaque heure ; moins lisible qu’un graphique, et beaucoup plus beau.",
      "La pluie est revenue, tiède. Les porteuses n’ont plus besoin de sortir : c’est le seul cadeau que le ciel fasse encore sans conditions.",
      "Après des heures de silence, une ventileuse a dit : « On fait de l’hiver avec des ailes d’été. » Personne n’a trouvé à redire, alors tout le monde a continué.",
      "La mésange s’est posée sur la fenêtre, juste à côté du pot. Tout le monde a retenu son souffle ; elle venait seulement voir.",
      "Le volet de la maison vide bat au vent depuis ce matin. Ce n’est que le vent, mais tout le monde sursaute à chaque coup : l’espoir est un réflexe difficile à perdre.",
      "On a rebaptisé la Chambre froide « open space réfrigéré ». C’est le premier changement de nom qui ait remonté le moral.",
      "Les gardiennes surveillent aussi la porte de la Chambre froide, maintenant. On a toujours gardé le miel ; c’est la première fois qu’on garde une température.",
      "Une libellule s’est posée sur la planche d’envol, les ailes en vitrail, a tout regardé et s’en est allée. Les clients de passage ne paient pas, mais ils font de la publicité.",
      "Le jardin a vu passer un renard, un chevreuil et trois chats qui n’appartiennent plus à personne. La vie sauvage reprend le quartier, avec des manières de propriétaire.",
      { t: "Le Vieux a donné le compte à voix haute, ce soir : {heures}. On a applaudi ; c’est la première fois qu’on applaudit un nombre.", si: {"drapeau": ["vieux", "dedans"]} },
      "Les porteuses ont trouvé une flaque fraîche à l’ombre du garage. Elles en parlent comme d’une source sacrée ; c’est une flaque, mais on manque de sacré.",
      "La nuit, on entend la Chambre froide ronronner à travers les cadres. Le seul climatiseur au monde qui fonctionne à l’amour-propre.",
      { t: "Une ventileuse a demandé à quoi servirait le froid, une fois fabriqué. On lui a montré le pot sur la fenêtre ; elle a regardé longtemps, puis elle est retournée ventiler.", si: {"etape": [">=", 4]} },
      { t: "La rosette du pot a pris une feuille de plus cette semaine. On l’a comptée trois fois ; on compte tout, maintenant, c’est contagieux.", si: {"etape": [">=", 4]} },
      "Certains jours, les heures de froid montent moins vite que les morts. On ne compare pas les deux colonnes ; on les remplit.",
      "Le bourdon s’est mis à ventiler avec nous, bruyamment, à contretemps. On le laisse faire : c’est le stagiaire le plus motivé qu’on ait jamais eu.",
      "La direction a proposé de réduire l’effectif de la Chambre froide pour économiser du miel. La Chambre froide a perdu un degré dans l’heure ; la proposition a été retirée.",
      "Dans le grenier de la maison vide, des guêpes ont bâti un nid de papier gris. Des origamis sans plieur : on ne se sent pas visées, juste un peu concurrencées.",
      "Le soleil se lève et se couche exactement où il faut pour la saison. Lui ne s’est jamais trompé ; c’est en bas que ça coince.",
      "Plus de nouvelles de personne, sauf du garage et du bourdon. Deux contacts : c’est peu, mais c’est deux de plus que zéro.",
      "Les porteuses rentrent les ailes lourdes et ressortent aussitôt. Un humain aurait dit « bosseuses » ; elles diraient « fraîcheur », si elles parlaient.",
      "La gestion de crise a ses rituels : un battement d’ailes, une goutte, un degré, et on recommence. Les humains appelaient ça la résilience et vendaient des livres dessus.",
      "Une souris a creusé jusqu’au pied de la Chambre froide pour y dormir au frais. On ne dit rien : c’est une locataire, elle connaît ses droits.",
      "Les ventileuses vibrent toutes ensemble, et ça fait une note, grave et tenue. Ce n’est pas de la musique ; c’est juste ce qu’on entendrait si le froid avait une voix.",
      "Le jardin est devenu une jungle à hauteur d’abeille. Plus personne ne passe la tondeuse ; c’est la meilleure nouvelle qu’on ait eue de la part des humains."
    ],
    sortieOk: [
      "Sortie réussie : un mahonia a fleuri dans un jardin vide, juste pour nous, semble-t-il.",
      "Les butineuses ont trouvé un lierre attardé, qui fleurissait l’air gêné, comme quelqu’un qui arrive en retard à sa propre fête.",
      "Le soleil et les fleurs étaient d’accord, pour une fois. Il faut en profiter, ça n’arrivera pas deux fois cette semaine.",
      "Des pissenlits en janvier. On ne pose pas de questions, on remplit les corbeilles.",
      "Les fleurs étaient là, les abeilles aussi : la base du métier, devenue un coup de chance.",
      "Une haie de prunelliers en fleur, en plein décembre. On ne sait pas ce qu’elle fête ; on fête avec elle.",
      "Récolte. Petite, mais récolte : ces temps-ci, on ne fait plus la différence.",
      "Le saule a ouvert ses chatons avec un mois d’avance. On n’aime pas les avances, mais on aime le saule.",
      "Quelques heures de faux printemps, et tout le monde dehors. On a rapporté de quoi tenir une semaine, et l’envie d’y croire.",
      "Les fleurs étaient là, à une heure qu’on ne leur avait pas demandée. On ne va pas se plaindre."
    ],
    sortieRate: [
      "Ni fleur ni rien. Les butineuses rentrent les corbeilles vides et les ailes un peu plus usées.",
      "Sortie inutile : le soleil promettait, les fleurs n’ont pas suivi.",
      "Trois heures de vol pour vérifier un mensonge, et le retour dans le froid du soir.",
      "Le noisetier avait fini, le saule n’avait pas commencé. Entre les deux, il y avait nous, et rien à manger.",
      "Sortie perdue. On ne compte plus les sorties perdues ; on compte celles qui reviennent.",
      "Le prunier a fleuri hier et gelé cette nuit. On est arrivées entre les deux, pile à l’heure du drame.",
      "Rien. Le soleil, lui, avait l’air content de lui.",
      "Retour bredouille. Les butineuses ont l’habitude, et c’est ça le pire.",
      "On est sorties pour une fleur qu’une éclaireuse avait vue la veille. Elle n’y était plus ; l’éclaireuse non plus.",
      "Vol inutile, ailes usées. Une sortie qui coûte plus qu’elle ne rapporte : la direction appelle ça un investissement."
    ],
    frisson: [
      "Une vraie vague de froid, d’une nuit. Toute la grappe frissonne, et pour une fois on a froid pour de bonnes raisons.",
      "Le froid revient, la grappe se serre. C’est presque une bonne nouvelle, et ça dit tout de la saison.",
      "Les muscles du vol tremblent à vide pour chauffer la reine. On n’a jamais été aussi contentes d’avoir froid."
    ],
    horsLigne: [
      "{duree} d’absence. On a gardé la boutique : {n} ouvrières sont mortes, ce qui, rapporté au temps, est un excellent chiffre.",
      "Te revoilà, après {duree}. La ruche a tourné sans toi, ce qui devrait te vexer un peu.",
      "Retour après {duree}. Les ouvrières nées entre-temps ne savent pas qui tu es ; présente-toi, c’est l’usage.",
      "{duree} d’absence. Rien n’a brûlé, une partie du personnel est morte, et la direction parle d’une période calme.",
      "{duree} sans toi. On s’est débrouillés ; on est très bons pour se débrouiller sans qu’on nous remercie."
    ],
    reprise: [
      "Fin. Non : on reprend au jour {jour}, les faux-bourdons ont gardé une copie.",
      "La ruche s’est effondrée. On rembobine au jour {jour} ; ne demande pas comment, on a nos méthodes.",
      "Effondrement. On va faire comme si on n’avait rien vu : retour au jour {jour}.",
      "Partie terminée, comme disaient les humains. Retour au jour {jour}, et cette fois, garde quelqu’un en vie."
    ],
    printemps: [
      "Le printemps va plus vite, cette fois. Tu connais le chemin ; les fleurs, elles, ne le savent pas encore."
    ]
  },

  sequences: {
    carnet: [
      { t: "Carnet du toit : « 12 avril. Ruche 1 : forte, calme. RAS. »", voix: "carnet", si: { jour: [">=", 40] } },
      { t: "Sur le carnet posé sur le toit, l’humain a écrit « RAS », comme à chaque visite. Très belle écriture, pour quelqu’un qui ne remarque rien.", si: { jour: [">=", 45] } },
      { t: "Carnet du toit : « 3 mai. Ruche 1 : essaimage probable. Ruches 2 à 9 : RAS. »", voix: "carnet", si: { jour: [">=", 65] } },
      { t: "Carnet du toit : « 18 juin. Récolte. RAS. »", voix: "carnet", si: { jour: [">=", 110] } },
      { t: "Carnet du toit : « 2 août. Tilleul fini depuis longtemps. Bizarre. RAS. »", voix: "carnet", si: { jour: [">=", 155] } },
      { t: "Carnet du toit : « 20 septembre. Pas de lierre. RAS ? »", voix: "carnet", si: { jour: [">=", 205] } },
      { t: "Carnet du toit : « 14 novembre. Noisetier en fleur. Je note, c’est tout. »", voix: "carnet", si: { jour: [">=", 260] } },
      { t: "Carnet du toit : « 9 janvier. Ruches 2 à 9 mortes. Cause inconnue. RAS. »", voix: "carnet", si: { jour: [">=", 315] } },
      { t: "Il a gardé « RAS ». Par habitude, ou parce qu’il n’existe pas d’abréviation pour ça.", si: { jour: [">=", 316] } },
      { t: "Carnet du toit : « 3 février. Cerisier en fleur. 3 février. »", voix: "carnet", si: { jour: [">=", 340] } },
      { t: "Carnet du toit : « Ruche 1 vivante. Je ne sais pas comment. Je pars quelques jours. »", voix: "carnet", si: { jour: [">=", 372] } },
      { t: "L’humain en combinaison blanche n’est pas revenu. Le carnet gondole sous la pluie, ouvert à la dernière page.", si: { jour: [">=", 395] } }
    ],
    silences: [
      { t: "Pas de nouvelles du Verger aujourd’hui. Ni hier, maintenant qu’on y pense.", voix: "nouvelles" },
      { t: "La ruche du Talus a envoyé un message très court, puis plus rien. Les mâles disent qu’il y était question de douceur.", voix: "nouvelles" },
      { t: "Le Cimetière ne répond plus. C’était le nom d’une ruche ; c’est devenu une description.", voix: "nouvelles" },
      { t: "Dernier message de la colonie du Vieux Chêne : « Il fait doux, les fleurs sont venues en janvier, on sort les voir. » Depuis, le ciel de l’est ne dit plus rien.", voix: "nouvelles" },
      { t: "Les mâles reviennent du rassemblement avec une drôle de tête. Ils disent qu’ils étaient presque seuls là-haut, cette fois.", voix: "nouvelles" },
      { t: "École, Lavoir, Garage : silence partout. On arrête de compter, ça fait du bien.", voix: "nouvelles" },
      { t: "Aucune ruche n’a envoyé de nouvelles aujourd’hui. Demain, on enverra quand même les nôtres, au cas où.", voix: "nouvelles" }
    ],
    dehors: [
      { t: "Une traînée d’odeur vers l’est, ce matin, posée sur les branches comme un fil. Personne ne sait qui l’a laissée.", voix: "dehors" },
      { t: "Les éclaireuses ont trouvé un lierre en fleur exactement là où une odeur de mâle les attendait. Coïncidence, dit la direction, qui n’aime pas les dettes.", voix: "dehors" },
      { t: "Le Vieux est sur la planche d’envol, ce matin. Il ne demande pas à entrer : il regarde dans quelle direction partent les butineuses, et il corrige.", voix: "dehors", si: { drapeau: ["vieux", "dehors"] } },
      { t: "Une odeur de mâle vers le nord, très haut, très loin. Ça ressemble à un chemin ; ça ressemble aussi à un piège, mais les pièges ne sentent pas le frère.", voix: "dehors" },
      { t: "Plus d’odeur depuis trois jours. Puis, ce matin, une seule, très faible, qui dit : par là.", voix: "dehors" }
    ],
    village: [
      { t: "L’humain a planté des fleurs en plastique sur son balcon. On a vérifié deux fois, par conscience professionnelle.", si: { jour: [">=", 60] } },
      { t: "Plus de voitures sur la route depuis une semaine. Le silence a une odeur, on ne s’y attendait pas : celle de l’herbe qu’on ne coupe plus.", si: { jour: [">=", 300] } },
      { t: "Le soir, les fenêtres du village ne s’allument plus. Les humains étaient bruyants, sales et imprévisibles ; c’est fou ce qu’on s’habitue.", si: { jour: [">=", 350] } },
      { t: "Les cloches de l’église ne sonnent plus les heures. Ce n’est pas grave, plus personne n’était à l’heure, ni les fleurs ni le reste.", si: { jour: [">=", 400] } },
      { t: "Un chien passe seul sur la route, digne, comme s’il savait où il allait. C’est le dernier à faire semblant.", si: { jour: [">=", 440] } }
    ]
  },

  /* ───────── JALONS (15 moments du god mode + révélations et épilogue, déclenchés à la main) ───────── */
  jalons: [
    { id: "a1-jour1", acte: 1, pct: 0, titre: "Acte 1 — Jour 1", quand: { jour: [">=", 1] },
      textes: [
        "Une fleur, une abeille, aucun problème. Note ce moment quelque part : il ne se représentera pas.",
        "Tu es la ruche. Pas une abeille : toutes à la fois, ce qui simplifie énormément les entretiens annuels.",
        "Touche la fleur. C’est tout le métier, au début ; le reste viendra avec les problèmes."
      ],
      effets: [{ scene: "prairie" }, { peindre: "printemps" }, { clic: "butiner" }, { fixer: { froid: 714 } }],
      gm: { jour: 1, acte: 1, saison: "printemps", pop: 0, fb: 0, reine: 1, nectar: 0, miel: 0, cire: 0, froid: 714, etape: 0, achats: {}, drapeaux: {}, vus: [] } },

    { id: "a1-danse", acte: 1, pct: 1, titre: "Acte 1 — La première danse (choix 1 %)", quand: { tout: [{ jour: [">=", 3] }, { achat: "ponte" }] },
      textes: [], effets: [{ danse: { genre: "fretillante" } }, { choix: "danse" }],
      gm: { jour: 3, acte: 1, saison: "printemps", pop: 40, fb: 0, reine: 1, nectar: 30, miel: 15, cire: 0, froid: 714, etape: 0, achats: { ponte: 1 }, drapeaux: {}, vus: ["a1-jour1"] } },

    { id: "a1-cire", acte: 1, pct: 5, titre: "Acte 1 — La cire et la danse", quand: { achat: "tablettes-cire" },
      textes: [
        "Les jeunes ouvrières sécrètent la cire par huit glandes sous le ventre. On appelle ça le bâtiment ; elles appellent ça la puberté.",
        "Premier rayon bâti. Pas de permis, pas d’architecte, pas de retard de chantier : les humains n’ont jamais compris comment."
      ],
      effets: [{ debloquer: ["danse-localisation", "vols-orientation"] }],
      gm: { jour: 35, acte: 1, saison: "printemps", pop: 900, fb: 0, reine: 1, nectar: 200, miel: 150, cire: 5, froid: 714, etape: 0,
            achats: { ponte: 1, alveole: 6, receptrices: 2, "tablettes-cire": 1 }, drapeaux: { danse: "suivie" }, vus: ["a1-jour1", "a1-danse"] } },

    { id: "a1-fauxbourdons", acte: 1, pct: 11, titre: "Acte 1 — Les faux-bourdons et le Vieux", quand: { achat: "faux-bourdon" },
      textes: [
        "Premiers faux-bourdons. Ils ont de très grands yeux, de très grandes ailes, et un projet de vie qui tient en un seul rendez-vous.",
        "Un vieux mâle est entré avec eux, une aile froissée, l’air de connaître les lieux. Il se fait appeler le Vieux, ce qui est impossible en mai, et il a déjà pris la meilleure place."
      ],
      effets: [{ vieux: "dedans" }, { debloquer: ["nourrisseuse", "seminaire"] }],
      gm: { jour: 80, acte: 1, saison: "printemps", pop: 6000, fb: 1, reine: 1, nectar: 900, miel: 1200, cire: 60, froid: 714, etape: 0,
            achats: { ponte: 1, alveole: 20, receptrices: 5, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 1 },
            drapeaux: { danse: "suivie" }, vus: ["a1-jour1", "a1-danse", "a1-cire"] } },

    { id: "a1-frelon", acte: 1, pct: 16, titre: "Acte 1 — Le frelon et l’humain", quand: { jour: [">=", 105] },
      textes: [
        "Un frelon fait du sur-place devant l’entrée, comme un taxi qui attend. Les gardiennes l’enveloppent et le cuisent ; réunion sécurité annulée, faute d’ordre du jour.",
        "Un humain en combinaison blanche soulève le toit, enfume tout le monde et repart avec deux cadres. Les cosmonautes ont des mœurs étranges, mais ils referment toujours derrière eux."
      ],
      effets: [{ son: "frelon" }, { debloquer: ["gardienne", "piege-frelon", "fumee"] }, { evenement: "humain-sirop" }],
      gm: { jour: 105, acte: 1, saison: "ete", pop: 14000, fb: 40, reine: 1, nectar: 3000, miel: 6000, cire: 300, froid: 714, etape: 0,
            achats: { ponte: 1, alveole: 35, receptrices: 7, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 12, nourrisseuse: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons"] } },

    { id: "a1-essaimage", acte: 1, pct: 20, titre: "Acte 1 — Premier essaimage", quand: { un: [{ pop: [">=", 30000] }, { jour: [">=", 150] }] },
      textes: [
        "Les rayons sont pleins, l’air est épais, et les nourrices élèvent des reines en secret. Chez nous, ça s’appelle un déménagement ; chez les humains, une restructuration.",
        "Essaimage : la reine part avec la moitié du personnel et la trésorerie. Tu hérites des locaux et de quelques princesses pas encore écloses ; bonne passation.",
        "L’ancienne reine s’installe dans un vieux chêne, à l’est. Elle promet d’écrire."
      ],
      effets: [{ essaimage: { abeilles: 0.5, stock: 0.4, bonus: { prod: 1.5 } } }, { son: "essaim" }, { evenement: "chant-reines" }, { debloquer: ["colonie-satellite", "hausse"] }],
      gm: { jour: 140, acte: 1, saison: "ete", pop: 30000, fb: 120, reine: 1, nectar: 8000, miel: 20000, cire: 1200, froid: 714, etape: 0,
            achats: { ponte: 1, alveole: 55, receptrices: 9, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 25, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon"] } },

    { id: "a1-plansocial", acte: 1, pct: 25, titre: "Acte 1 — Le plan social (choix 25 %)", quand: { jour: [">=", 185] },
      textes: [], effets: [{ choix: "plan-social" }],
      gm: { jour: 185, acte: 1, saison: "automne", pop: 45000, fb: 300, reine: 1, nectar: 30000, miel: 150000, cire: 6000, froid: 714, etape: 0,
            achats: { ponte: 1, alveole: 80, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 1, hausse: 1, ventilation: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage"] } },

    { id: "a2-automne", acte: 2, pct: 28, titre: "Acte 2 — L’automne en avance", quand: { jour: [">=", 200] },
      textes: [
        "L’automne est arrivé avec trois semaines d’avance et l’air de ne pas savoir quoi faire de lui.",
        "Les fleurs se font rares. Les butineuses rentrent bredouilles, avec la mine de commerciaux en fin de trimestre."
      ],
      effets: [{ acte: 2 }, { scene: "automne" }, { peindre: "automne" }, { debloquer: ["abeilles-hiver", "etancheite", "gelee-royale", "grappe"] }],
      gm: { jour: 200, acte: 2, saison: "automne", pop: 42000, fb: 300, reine: 1, nectar: 20000, miel: 200000, cire: 8000, froid: 714, etape: 0,
            achats: { ponte: 1, alveole: 85, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 1, hausse: 1, ventilation: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse", fauxBourdons: "gardes" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage", "a1-plansocial"] } },

    { id: "a2-hivertiede", acte: 2, pct: 40, titre: "Acte 2 — L’hiver tiède", quand: { jour: [">=", 280] },
      textes: [
        "L’hiver est là, d’après le calendrier. Le thermomètre, lui, se croit en avril, et le noisetier lui donne raison.",
        "On nous avait promis que l’hiver venait. Il est venu sans le froid, comme un invité qui oublie le cadeau."
      ],
      effets: [{ scene: "hiver-tiede" }, { peindre: "delave" }, { fixer: { froid: 0 } }, { clic: "sortie" }, { debloquer: ["sortie", "memoire-fleurs", "frisson"] }],
      gm: { jour: 280, acte: 2, saison: "hiver", pop: 30000, fb: 280, reine: 0.9, nectar: 4000, miel: 400000, cire: 12000, froid: 0, etape: 0,
            achats: { ponte: 1, alveole: 90, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 2, hausse: 1, ventilation: 1, "abeilles-hiver": 1, etancheite: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse", fauxBourdons: "gardes" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage", "a1-plansocial", "a2-automne"] } },

    { id: "a2-silences", acte: 2, pct: 45, titre: "Acte 2 — Les silences", quand: { jour: [">=", 330] },
      textes: [
        { t: "Les nouvelles des autres ruches arrivent plus rarement, et plus courtes. Personne ne le dit ; tout le monde écoute.", si: { drapeau: ["fauxBourdons", "gardes"] } },
        { t: "Depuis le départ des mâles, plus personne ne rapporte de nouvelles. Le monde continue sans doute ; on n’en a plus la preuve.", si: { drapeau: ["fauxBourdons", "expulses"] } }
      ],
      effets: [],
      gm: { jour: 330, acte: 2, saison: "hiver", pop: 24000, fb: 250, reine: 0.8, nectar: 2000, miel: 300000, cire: 12000, froid: 18, etape: 0,
            achats: { ponte: 1, alveole: 90, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 2, hausse: 1, ventilation: 1, "abeilles-hiver": 1, etancheite: 1, sortie: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse", fauxBourdons: "gardes" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede"] } },

    { id: "a2-reinenuee", acte: 2, pct: 48, titre: "Acte 2 — La reine ou la nuée", quand: { jour: [">=", 380] },
      textes: [], effets: [{ choix: "reine-nuee" }],
      gm: { jour: 380, acte: 2, saison: "hiver", pop: 20000, fb: 220, reine: 0.6, nectar: 1500, miel: 180000, cire: 12000, froid: 31, etape: 0,
            achats: { ponte: 1, alveole: 90, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 2, hausse: 1, ventilation: 1, "abeilles-hiver": 1, etancheite: 1, sortie: 1, "memoire-fleurs": 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse", fauxBourdons: "gardes" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences"] } },

    { id: "a2-depart", acte: 2, pct: 50, titre: "Acte 2 — Partir ou rester (choix 50 %)", quand: { jour: [">=", 410] },
      textes: [], effets: [{ danse: { genre: "debat" } }, { choix: "depart" }],
      gm: { jour: 410, acte: 2, saison: "hiver", pop: 19000, fb: 200, reine: 0.8, nectar: 1500, miel: 220000, cire: 12000, froid: 26, etape: 0,
            achats: { ponte: 1, alveole: 90, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 2, hausse: 1, ventilation: 1, "abeilles-hiver": 1, etancheite: 1, sortie: 1, "memoire-fleurs": 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse", fauxBourdons: "gardes", reineNuee: "reine" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee"] } },

    { id: "a2-hiverquidure", acte: 2, pct: 62, titre: "Acte 2 — L’hiver qui dure", quand: { jour: [">=", 470] },
      textes: [
        "Un jour sans fin, version saison : on se réveille, c’est toujours l’hiver, et il fait dix-sept degrés.",
        "Le calendrier jure que c’est le deuxième hiver. La grappe jure que c’est le même, qui n’est jamais reparti."
      ],
      effets: [],
      gm: { jour: 470, acte: 2, saison: "hiver", pop: 13000, fb: 150, reine: 0.7, nectar: 1000, miel: 260000, cire: 9000, froid: 40, etape: 0,
            achats: { ponte: 1, alveole: 90, receptrices: 12, "tablettes-cire": 1, "danse-localisation": 1, "vols-orientation": 1, "faux-bourdon": 40, nourrisseuse: 1, gardienne: 1, "piege-frelon": 1, propolis: 1, "colonie-satellite": 2, hausse: 1, ventilation: 1, "abeilles-hiver": 1, etancheite: 1, sortie: 1, "memoire-fleurs": 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", sirop: "refuse", fauxBourdons: "gardes", reineNuee: "reine", voie: "partir" }, vus: ["a1-jour1", "a1-danse", "a1-cire", "a1-fauxbourdons", "a1-frelon", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee", "a2-depart"] } },

    { id: "a3-traversee", acte: 3, pct: 72, titre: "Acte 3 — La Traversée", quand: { tout: [{ drapeau: ["voie", "partir"] }, { jour: [">=", 560] }] },
      textes: [
        "La nuée s’élève au-dessus des collines. Vu d’en haut, tout ce que les humains ont construit tient encore debout ; il ne manque que les humains.",
        "On vole vers le nord, là où le froid tiendrait encore. On n’a pas de carte, seulement une direction et des mâles qui ont l’air sûrs d’eux."
      ],
      effets: [{ acte: 3 }, { scene: "traversee-1" }, { peindre: "ruines" }, { clic: "voler" }, { debloquer: ["grappe-volante"] }],
      gm: { jour: 560, acte: 3, saison: "hiver", pop: 11000, fb: 120, reine: 0.7, nectar: 0, miel: 300000, cire: 6000, froid: 52, etape: 0,
            achats: { ponte: 1, "danse-localisation": 1, "abeilles-hiver": 1, sortie: 1, "memoire-fleurs": 1, routes: 1, vent: 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", fauxBourdons: "gardes", reineNuee: "reine", voie: "partir" }, vus: ["a1-jour1", "a1-danse", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee", "a2-depart", "a2-hiverquidure"] } },

    { id: "a3-siege", acte: 3, pct: 72, titre: "Acte 3 — Le Siège", quand: { tout: [{ drapeau: ["voie", "rester"] }, { jour: [">=", 560] }] },
      textes: [
        "Les ventileuses prennent leur poste à la Chambre froide. Une ruche qui fabrique l’hiver : aucun manuel n’en parle, ce qui est le propre des bonnes idées et des très mauvaises.",
        "Dehors, il fait quinze degrés en février. Dedans, une cellule apprend à se souvenir de janvier."
      ],
      effets: [{ acte: 3 }, { scene: "siege" }, { peindre: "delave" }, { clic: "ventiler" }, { debloquer: ["arche", "cire-isolante"] }],
      gm: { jour: 560, acte: 3, saison: "hiver", pop: 12000, fb: 120, reine: 0.7, nectar: 0, miel: 250000, cire: 40000, froid: 60, etape: 0,
            achats: { ponte: 1, "danse-localisation": 1, "abeilles-hiver": 1, sortie: 1, "memoire-fleurs": 1, "chambre-froide": 1, "porteuses-eau": 1 },
            drapeaux: { danse: "ignoree", vieux: "dedans", fauxBourdons: "gardes", reineNuee: "reine", voie: "rester" }, vus: ["a1-jour1", "a1-danse", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee", "a2-depart", "a2-hiverquidure"] } },

    { id: "a3-cratere", acte: 3, pct: 94, titre: "Acte 3 — Le Cratère", quand: { tout: [{ drapeau: ["voie", "partir"] }, { etape: [">=", 5] }] },
      textes: [
        "Le cratère. Au fond, il gèle encore la nuit, et les fleurs savent exactement quel jour on est.",
        "Le nombre en haut de l’écran grimpe enfin. Ne cherche pas, c’est sûrement un bug.",
        { t: "Le Vieux s’est posé sur le bord du cratère, a regardé la neige, et ne s’est pas relevé. Il avait l’air de quelqu’un qui a fini de compter.", si: { drapeau: ["vieux", "dedans"] } },
        { t: "Sur le bord du cratère, une dernière odeur de mâle, puis plus rien. Quelqu’un nous attendait ici, et il a cessé d’attendre quand on est arrivées.", si: { drapeau: ["vieux", "dehors"] } }
      ],
      effets: [{ scene: "cratere" }, { peindre: "neige" }, { vieux: "mort" }],
      gm: { jour: 640, acte: 3, saison: "hiver", pop: 8000, fb: 60, reine: 0.5, nectar: 0, miel: 80000, cire: 4000, froid: 700, etape: 5,
            achats: { ponte: 1, "abeilles-hiver": 1, sortie: 1, routes: 1, vent: 1, "grappe-volante": 1 },
            drapeaux: { danse: "suivie", vieux: "dedans", fauxBourdons: "gardes", reineNuee: "reine", voie: "partir" }, vus: ["a1-jour1", "a1-danse", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee", "a2-depart", "a2-hiverquidure", "a3-traversee"] } },

    { id: "a3-chambre", acte: 3, pct: 94, titre: "Acte 3 — La Chambre froide", quand: { tout: [{ drapeau: ["voie", "rester"] }, { etape: [">=", 5] }] },
      textes: [
        "Mille heures de froid, fabriquées à la force des ailes. Dans le pot de la fenêtre, quelque chose a compris le message.",
        { t: "Le Vieux est mort à la porte de la Chambre froide, une antenne tournée vers la fenêtre. Il avait l’air de quelqu’un qui a fini de compter.", si: { drapeau: ["vieux", "dedans"] } },
        { t: "On a retrouvé le Vieux sur la planche d’envol, ce matin, immobile, tourné vers la fenêtre. Il n’était jamais rentré ; il n’était jamais parti non plus.", si: { drapeau: ["vieux", "dehors"] } }
      ],
      effets: [{ scene: "chambre-froide" }, { peindre: "neige" }, { vieux: "mort" }],
      gm: { jour: 640, acte: 3, saison: "hiver", pop: 9000, fb: 60, reine: 0.5, nectar: 0, miel: 60000, cire: 30000, froid: 1000, etape: 5,
            achats: { ponte: 1, "abeilles-hiver": 1, sortie: 1, "chambre-froide": 1, "porteuses-eau": 1, arche: 1, "cire-isolante": 1 },
            drapeaux: { danse: "ignoree", vieux: "dedans", fauxBourdons: "gardes", reineNuee: "reine", voie: "rester" }, vus: ["a1-jour1", "a1-danse", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee", "a2-depart", "a2-hiverquidure", "a3-siege"] } },

    { id: "a3-fleur", acte: 3, pct: 99, titre: "Acte 3 — La Dernière Fleur (choix 99 %)", quand: { un: [{ tout: [{ vu: "a3-cratere" }, { froid: [">=", 1000] }] }, { vu: "a3-chambre" }] },
      textes: [
        { t: "Sous une serre aux vitres crevées, une pulsatille. Une seule, violette, duveteuse, et parfaitement à l’heure.", si: { drapeau: ["voie", "partir"] } },
        { t: "Dans le pot fêlé de la fenêtre, une pulsatille a fleuri. L’apiculteur l’avait plantée avant de partir ; elle attendait son hiver, et c’est toi qui le lui as donné.", si: { drapeau: ["voie", "rester"] } }
      ],
      effets: [{ scene: "serre" }, { choix: "derniere-fleur" }],
      gm: { jour: 660, acte: 3, saison: "printemps", pop: 7000, fb: 50, reine: 0.4, nectar: 0, miel: 40000, cire: 3000, froid: 1000, etape: 5,
            achats: { ponte: 1, "abeilles-hiver": 1, sortie: 1, routes: 1, vent: 1, "grappe-volante": 1 },
            drapeaux: { danse: "suivie", vieux: "mort", fauxBourdons: "gardes", reineNuee: "reine", voie: "partir" }, vus: ["a1-jour1", "a1-danse", "a1-essaimage", "a1-plansocial", "a2-automne", "a2-hivertiede", "a2-silences", "a2-reinenuee", "a2-depart", "a2-hiverquidure", "a3-traversee", "a3-cratere"] } },

    { id: "a3-revelations", acte: 3, pct: 99, titre: "Acte 3 — Les révélations",
      textes: [], effets: [{ revelations: true }, { fin: "auto" }],
      gm: { jour: 661, acte: 3, saison: "printemps", pop: 7000, fb: 50, reine: 0.4, nectar: 0, miel: 40000, cire: 3000, froid: 1000, etape: 5, achats: {},
            drapeaux: { danse: "suivie", vieux: "mort", fauxBourdons: "gardes", reineNuee: "reine", voie: "partir", fleur: "epargnee" }, vus: ["a3-fleur"] } },

    { id: "epilogue", acte: 3, pct: 100, titre: "Épilogue — Le printemps suivant",
      textes: [], effets: [{ scene: "epilogue" }, { peindre: "printemps-final" }],
      gm: { jour: 1, acte: 1, saison: "printemps", pop: 0, fb: 0, reine: 1, nectar: 0, miel: 0, cire: 0, froid: 1000, etape: 0, achats: {},
            drapeaux: { danse: "suivie", fauxBourdons: "gardes", voie: "partir", fleur: "epargnee" }, vus: [] } }
  ],

  /* ───────── CHOIX (4 majeurs, 5 secondaires) ───────── */
  choix: [
    { id: "danse", pct: 1, majeur: true, mode: "cartes",
      texte: "Une éclaireuse rentre et danse sur le rayon : des huit frénétiques, l’abdomen qui frétille. Elle indique un champ loin, très loin, au-delà de ce que la direction juge raisonnable.",
      options: [
        { id: "suivre", libelle: "Suivre la danse", sousTitre: "Le monde est grand, et il a des fleurs.",
          effets: [{ drapeau: { danse: "suivie" } }, { mod: { cle: "mBut", mul: 1.25 } }, { mod: { cle: "morts", mul: 1.1 } }, { mod: { cle: "dansesSecretes", mul: 3 } }, { debloquer: ["eclaireuses", "champs-lointains", "langage-danses"] }],
          suite: ["Trois cents ouvrières partent vers l’horizon. Il en reviendra deux cent quatre-vingts, et un goût du voyage qui coûtera cher."] },
        { id: "ignorer", libelle: "Rester près de la maison", sousTitre: "Le monde est grand, justement.",
          effets: [{ drapeau: { danse: "ignoree" } }, { mod: { cle: "mMielMax", mul: 1.3 } }, { mod: { cle: "morts", mul: 0.9 } }, { mod: { cle: "mBut", mul: 0.9 } }, { debloquer: ["rayon-serre", "garde-rapprochee", "economie-domestique"] }],
          suite: ["La danseuse se calme, vexée. On butinera le jardin d’à côté, on rentrera tôt, on stockera : une gestion de bon père de famille, sans le père."] }
      ] },

    { id: "plan-social", pct: 25, majeur: true, mode: "cartes",
      texte: "Septembre. La tradition veut qu’on mette les faux-bourdons dehors avant l’hiver ; la tradition n’a jamais dormi dehors.",
      options: [
        { id: "expulser", libelle: "Les mettre dehors", sousTitre: "Ils mangent pour quatre et n’ont jamais dit merci.",
          effets: [{ drapeau: { fauxBourdons: "expulses" } }, { tuer: { fb: 1 } }, { mod: { cle: "consoHiver", mul: 0.75 } }, { vieux: "dehors" }],
          suite: [
            "Les ouvrières traînent les mâles jusqu’à la planche d’envol et les y laissent. Le Maillon faible a rarement été aussi littéral.",
            { t: "Le Vieux est sorti le dernier, sans qu’on le pousse. Il s’est posé sur le bord, il a regardé l’est, et il n’a rien dit.", si: { vu: "a1-fauxbourdons" } }
          ] },
        { id: "garder", libelle: "Les garder", sousTitre: "On n’est pas des bêtes. Enfin si, mais pas à ce point.",
          effets: [{ drapeau: { fauxBourdons: "gardes" } }],
          suite: [
            "Les faux-bourdons restent. Ils remercient la direction en mangeant davantage, ce qui est une forme de reconnaissance.",
            "Les autres ruches ont fait le ménage. Ici, on garde des bouches inutiles pour l’hiver : bonté ou erreur de gestion, l’avenir tranchera."
          ] }
      ] },

    { id: "depart", pct: 50, majeur: true, mode: "cartes",
      texte: "Les éclaireuses dansent pour deux endroits à la fois : partir vers le froid, ou rester. Elles se donnent des coups de tête, comme en comité de direction, et attendent que tu tranches.",
      options: [
        { id: "partir", libelle: "Partir", sousTitre: "Là-bas, paraît-il, il fait encore froid.",
          effets: [{ drapeau: { voie: "partir" } }, { essaimage: { abeilles: 0.4, stock: 0.5, bonus: {} } }, { son: "essaim" }, { debloquer: ["routes", "vent"] }],
          suite: ["Toute la colonie s’arrache au rayon en une heure. On laisse le miel qu’on ne peut pas porter, les mortes, et l’adresse."] },
        { id: "rester", libelle: "Rester", sousTitre: "Si le froid ne vient plus, on le fabriquera.",
          effets: [{ drapeau: { voie: "rester" } }, { essaimage: { abeilles: 0.4, stock: 0.2, bonus: {} } }, { debloquer: ["chambre-froide", "porteuses-eau"] }],
          suite: [
            "Un tiers de la colonie part fonder une filiale dans le mur du garage, au cas où. On appelle ça un plan B ; personne ne sait ce qu’était le plan A.",
            "Les autres restent. Les ventileuses font un essai dans une cellule vide : une heure de battements d’ailes, deux degrés de moins, et une idée."
          ] }
      ] },

    { id: "derniere-fleur", pct: 99, majeur: true, mode: "attente", attente: 40,
      texte: "La reine a faim, la fleur ne demande rien. Pour une fois, personne ne t’oblige à cliquer.",
      options: [
        { id: "cueillir", declencheur: "clic", libelle: "", sousTitre: "",
          effets: [{ drapeau: { fleur: "cueillie" } }, { reine: 0.5 }, { jalon: "a3-revelations" }],
          suite: ["Le nectar est doux. Il paraît que c’était le dernier, ça aide pour le goût."] },
        { id: "epargner", declencheur: "attente", libelle: "", sousTitre: "",
          effets: [{ drapeau: { fleur: "epargnee" } }, { peindre: "printemps-final" }, { jalon: "a3-revelations" }],
          suite: ["Tu n’as rien fait. C’est la première fois que c’était exactement ce qu’il fallait."] }
      ] },

    { id: "sirop", mode: "cartes",
      texte: "L’humain pose un nourrisseur plein de sirop sur le toit. Du sucre blanc dans de l’eau tiède : la restauration rapide, livrée à domicile.",
      options: [
        { id: "accepter", libelle: "Se servir", sousTitre: "C’est gratuit, c’est le meilleur goût.",
          effets: [{ drapeau: { sirop: "accepte" } }, { ajouter: { miel: 800 } }, { mod: { cle: "maladies", mul: 1.2 } }],
          suite: ["Tout le monde se sert. Le miel de cette semaine aura un goût de rien, ce qui, paraît-il, plaît beaucoup aux humains."] },
        { id: "refuser", libelle: "Ne pas y toucher", sousTitre: "On a des principes, et des fleurs.",
          effets: [{ drapeau: { sirop: "refuse" } }, { mod: { cle: "chants", add: 5 } }],
          suite: ["Le sirop fermente sur le toit. Les guêpes du quartier y organisent une fête ; on n’est pas invitées, tant mieux."] }
      ] },

    { id: "reine-nuee", mode: "cartes",
      texte: "Il reste de quoi nourrir la reine ou la nuée, pas les deux. La reine fait savoir qu’elle a pleinement confiance en ton sens des priorités.",
      options: [
        { id: "reine", libelle: "Nourrir la reine", sousTitre: "La ponte, c’est l’avenir. L’avenir a faim.",
          effets: [{ drapeau: { reineNuee: "reine" } }, { reine: 0.4 }, { tuer: { pop: 0.15 } }],
          suite: ["La reine mange. Des milliers d’ouvrières meurent de faim dans la semaine, en silence ; elles ne savaient pas faire autrement."] },
        { id: "nuee", libelle: "Nourrir la nuée", sousTitre: "Une reine sans personne autour, c’est un titre, pas une ruche.",
          effets: [{ drapeau: { reineNuee: "nuee" } }, { reine: -0.4 }, { mod: { cle: "mPonte", mul: 0.6, jours: 40 } }],
          suite: ["La nuée mange, la reine maigrit et cesse de pondre. Elle fait savoir qu’elle s’en souviendra, ce qui est une menace sérieuse chez quelqu’un qui vit cinq ans."] }
      ] },

    { id: "pilleuses", mode: "cartes",
      texte: "Des abeilles inconnues se pressent à l’entrée, maigres, sans reine, avec l’odeur d’une ruche qui n’existe plus. Les gardiennes attendent tes instructions, antennes en avant.",
      options: [
        { id: "accueillir", libelle: "Les laisser entrer", sousTitre: "Elles butinaient comme nous, il y a un mois.",
          effets: [{ drapeau: { pilleuses: "accueillies" } }, { ajouter: { pop: 3000, miel: -0.1 } }, { mod: { cle: "chants", add: 5 } }],
          suite: ["Elles entrent, mangent, et se mettent au travail sans un mot. Au bout d’une semaine, plus personne ne sait qui venait d’où, ce qui est l’idée."] },
        { id: "refouler", libelle: "Les refouler", sousTitre: "On ne peut pas accueillir tout le rucher.",
          effets: [{ drapeau: { pilleuses: "refoulees" } }],
          suite: ["Les gardiennes font leur travail. Le soir, la planche d’envol est couverte de petites ailes, et la direction se félicite d’un contrôle efficace."] }
      ] },

    { id: "lentes", mode: "cartes",
      texte: "Les plus vieilles ne suivent plus. Ralentir pour elles, c’est perdre un jour ; les laisser, c’est en gagner un.",
      options: [
        { id: "attendre", libelle: "Les attendre", sousTitre: "On est parties ensemble.",
          effets: [{ mod: { cle: "coutEtape", mul: 1.15 } }],
          suite: ["On ralentit. Elles arrivent au soir, épuisées, et repartent le lendemain avec les autres : le travail d’équipe, version sans diapositives."] },
        { id: "laisser", libelle: "Les laisser", sousTitre: "Le rapport annuel ne retiendra que le délai.",
          effets: [{ tuer: { pop: 0.12 } }, { mod: { cle: "coutEtape", mul: 0.8 } }],
          suite: ["On les laisse sur un toit de voiture encore tiède. Elles agitent les antennes, ce qui ne veut rien dire chez nous ; on préfère croire que si."] }
      ] },

    { id: "mesange", mode: "cartes",
      texte: "Une mésange tape au trou de vol avec son bec, poliment, comme un livreur. Elle attend qu’une gardienne sorte voir ; elle a appris ce truc l’hiver dernier.",
      options: [
        { id: "sortir", libelle: "Envoyer les gardiennes", sousTitre: "C’est leur métier.",
          effets: [{ tuer: { pop: 0.05 } }],
          suite: ["Les gardiennes sortent. La mésange déjeune, s’essuie le bec et reviendra demain : un abonnement, en somme."] },
        { id: "ignorer", libelle: "Ne pas ouvrir", sousTitre: "On n’attend personne.",
          effets: [{ mod: { cle: "froidClic", mul: 0.9, jours: 5 } }],
          suite: ["Personne ne sort. La mésange tape une heure, puis va sonner ailleurs ; il ne reste plus grand monde chez qui sonner."] }
      ] }
  ],

  /* ───────── ÉVÉNEMENTS (tirés par le moteur selon acte, poids, conditions et intervalle en jours) ───────── */
  evenements: [
    /* Acte 1 */
    { id: "lavande", actes: [1], poids: 3, unique: true, quand: { tout: [{ achat: "danse-localisation" }, { jour: [">=", 120] }] },
      textes: ["Une éclaireuse danse longtemps, très longtemps : un champ de lavande, à trois kilomètres plein sud. Le rayon sent la Provence et l’adoucissant."],
      effets: [{ danse: { genre: "fretillante" } }, { debloquer: ["lavande"] }, { mod: { cle: "mBut", mul: 1.3, jours: 10 } }] },
    { id: "pluie", actes: [1, 2], poids: 4, intervalle: [8, 20],
      textes: [
        "Il pleut. Personne ne sort, et tout le monde transforme le nectar en miel en battant des ailes : du télétravail, en somme.",
        "Pluie toute la journée. Les butineuses restent au rayon et regardent dehors, comme des employés un lundi.",
        "Il pleut sur les fleurs, qui ferment boutique. On fait pareil."
      ],
      effets: [{ peindre: "pluie" }, { son: "pluie" }, { mod: { cle: "mBut", mul: 0.1, jours: 2 } }] },
    { id: "canicule", actes: [1], poids: 2, intervalle: [25, 45], quand: { saison: ["ete"] },
      textes: [
        "Trente-six degrés. Les ventileuses battent des ailes à l’entrée, les porteuses ramènent de l’eau, et le couvain garde ses trente-cinq degrés pile, comme une couveuse suisse.",
        "Canicule. Une partie de la colonie sort faire la barbe sur la façade, en grappe immobile, pour libérer de la place au frais."
      ],
      effets: [{ peindre: "canicule" }, { mod: { cle: "mBut", mul: 0.5, jours: 3 } }] },
    { id: "humain-visite", actes: [1], poids: 2, intervalle: [20, 35], quand: { jour: [">=", 60] },
      textes: [
        "L’humain ouvre le toit, soulève un cadre, regarde longtemps, le remet. Il cherche quelque chose ; il ne sait pas quoi, nous non plus.",
        "Visite de l’humain en combinaison. Il prend du miel, laisse de la fumée, et note quelque chose dans son carnet : une relation équilibrée, vue de son côté.",
        "L’humain est passé avec un enfant, tous deux en combinaison. Le petit a dit « elles sont jolies » ; on a décidé de ne piquer personne, cette fois."
      ],
      effets: [{ ajouter: { miel: -0.12 } }] },
    { id: "humain-sirop", actes: [1], poids: 0, unique: true, textes: [], choix: "sirop" },
    { id: "carnet", actes: [1, 2], poids: 3, intervalle: [12, 25], textes: [], effets: [{ sequence: "carnet" }] },
    { id: "village", actes: [1, 2], poids: 2, intervalle: [30, 60], textes: [], effets: [{ sequence: "village" }] },
    { id: "tracteur", actes: [1], poids: 1, unique: true, quand: { jour: [">=", 50] },
      textes: ["Un tracteur pulvérise le champ voisin. Le colza brille, les butineuses qui y étaient ne rentrent pas ; on appelle ça un effet secondaire."],
      effets: [{ tuer: { pop: 0.03 } }] },
    { id: "tondeuse", actes: [1], poids: 1, unique: true, quand: { jour: [">=", 70] },
      textes: ["L’humain tond la prairie le jour où le trèfle fleurit. La pelouse est impeccable, et il n’y a plus rien à manger dessus."],
      effets: [{ mod: { cle: "mBut", mul: 0.8, jours: 5 } }] },
    { id: "frelon", actes: [1, 2], poids: 3, intervalle: [10, 25], quand: { jour: [">=", 110] }, pool: "frelonRepousse", effets: [{ son: "frelon" }] },
    { id: "frelon-degats", actes: [1, 2], poids: 2, intervalle: [15, 30], quand: { jour: [">=", 120] }, pool: "frelonDegats", effets: [{ son: "frelon" }, { tuer: { pop: 0.02 } }] },
    { id: "essaim-voisin", actes: [1], poids: 1, unique: true, quand: { jour: [">=", 60] },
      textes: ["Un essaim inconnu passe au-dessus du jardin, nuage bourdonnant en quête d’une adresse. Personne ne propose de colocation."] },
    { id: "chant-reines", actes: [1], poids: 0, unique: true, enchainer: true,
      textes: ["Une jeune reine tûte dans les couloirs, ses sœurs encore enfermées lui répondent en couaquant. Chez nous, la succession se règle au chant, puis au dard.",
               "La gagnante sort pour son vol nuptial : une quinzaine de mâles, un seul rendez-vous, aucun survivant côté mâles. L’amour est dans le ciel, et il ne rappelle jamais."],
      effets: [{ son: "chant-reine" }] },
    { id: "orage", actes: [1, 2], poids: 1, intervalle: [30, 60],
      textes: ["Orage. La ruche se ferme comme un poing, et des milliers d’ouvrières font semblant de ne pas avoir peur du tonnerre."],
      effets: [{ peindre: "pluie" }, { son: "pluie" }, { mod: { cle: "mBut", mul: 0.1, jours: 1 } }] },
    { id: "pissenlit-presse", actes: [1], poids: 2, unique: true, quand: { jour: [">=", 30] },
      textes: ["Le pissenlit de mardi est déjà en graines. Il avait un train à prendre, sans doute."] },
    { id: "tilleul", actes: [1], poids: 3, unique: true, quand: { jour: [">=", 98] },
      textes: ["Les tilleuls fleurissent. Quelque part, un humain trempe une madeleine dans leur infusion et se souvient de tout ; nous, on oublie tout en six semaines, c’est plus simple pour la gestion du personnel."],
      effets: [{ mod: { cle: "mBut", mul: 1.4, jours: 15 } }] },
    { id: "record", actes: [1], poids: 1, intervalle: [40, 80], quand: { jour: [">=", 90] },
      textes: ["Record de production battu. La direction remercie les équipes et relève les objectifs de vingt pour cent, comme le veut la tradition."] },
    { id: "acarien", actes: [1, 2], poids: 1, intervalle: [40, 80], quand: { jour: [">=", 80] },
      textes: ["Un acarien rouge s’accroche au dos d’une ouvrière, comme un sac à dos que personne n’a demandé. Les nettoyeuses s’en occupent ; celles qui ne s’en occupent pas meurent plus tôt."],
      effets: [{ tuer: { pop: 0.01 } }] },
    { id: "sphinx", actes: [1, 2], poids: 1, unique: true, quand: { jour: [">=", 160] },
      textes: ["Un sphinx tête-de-mort entre en couinant et vide trois alvéoles avant qu’on comprenne. Il porte une tête de mort dessinée dans le dos ; on ne pourra pas dire qu’on n’était pas prévenues."],
      effets: [{ ajouter: { miel: -0.03 } }] },
    { id: "nouvelles", actes: [1], poids: 3, intervalle: [10, 20], quand: { fb: [">", 0] }, pool: "nouvelles" },
    { id: "pause-fb", actes: [1], poids: 1, unique: true, quand: { fb: [">=", 5] },
      textes: ["Les faux-bourdons sortent à quatorze heures et rentrent à dix-sept, épuisés de rien. Ils appellent ça « le rassemblement » et refusent d’en dire plus."] },
    { id: "vieux-tilleul", actes: [1], poids: 2, unique: true, quand: { tout: [{ jour: [">=", 110] }, { drapeau: ["vieux", "dedans"] }] },
      textes: ["Le tilleul a fleuri dix jours plus tôt que l’an dernier, d’après le Vieux. Le Vieux exagère, d’après tout le monde."] },

    /* Acte 2 */
    { id: "noisetier", actes: [2], poids: 3, unique: true, quand: { jour: [">=", 255] },
      textes: ["Le noisetier fleurit en novembre. Il est soit très en avance, soit très en retard ; lui-même a cessé de tenir les comptes."] },
    { id: "faux-printemps", actes: [2], poids: 3, intervalle: [25, 45], quand: { jour: [">=", 300] },
      textes: [
        "Dix-neuf degrés en janvier : les amandiers fleurissent, les ouvrières sortent, tout le monde fait comme si.",
        "Faux printemps. Les crocus sortent, les butineuses aussi, et pendant trois jours on se croirait dans une publicité pour un yaourt."
      ],
      effets: [{ peindre: "faux-printemps" }, { mod: { cle: "mBut", mul: 3, jours: 5 } }, { mod: { cle: "sortie", mul: 2, jours: 5 } }] },
    { id: "gel", actes: [2], poids: 3, intervalle: [25, 45], quand: { vu: "faux-printemps" },
      textes: [
        "Les amandiers avaient tout misé sur février. La nuit suivante, le gel est passé ramasser la mise.",
        "Gel d’une nuit, le temps de tuer les fleurs, puis l’hiver est reparti. Un vrai professionnel : il ne reste jamais plus que nécessaire."
      ],
      effets: [{ peindre: "gel" }, { tuer: { pop: 0.06 } }, { ajouter: { froid: 12 } }] },
    { id: "vol-proprete", actes: [2], poids: 2, unique: true, quand: { jour: [">=", 290] },
      textes: ["Journée douce : les ouvrières vont enfin faire dehors ce qu’elles retenaient depuis trois semaines. On appelle ça un vol de propreté ; elles appellent ça la liberté."] },
    { id: "canicule-automne", actes: [2], poids: 2, unique: true, quand: { jour: [">=", 215] },
      textes: ["Vingt-neuf degrés en octobre. Le lierre ne sait plus s’il doit fleurir ou faire semblant ; les ouvrières, elles, sortent, et s’usent."],
      effets: [{ peindre: "canicule" }, { tuer: { pop: 0.03 } }] },
    { id: "ruche-morte", actes: [2], poids: 2, unique: true, quand: { jour: [">=", 340] },
      textes: ["Une ruche morte au bout du verger : du miel plein les cadres, personne dedans. On le rapporte ; c’est du pillage ou de l’héritage, selon qui raconte."],
      effets: [{ ajouter: { miel: 40000 } }] },
    { id: "pic-vert", actes: [2], poids: 1, unique: true, quand: { jour: [">=", 300] },
      textes: ["Un pic vert creuse la paroi pour atteindre les larves. Il travaille avec un sérieux qu’on aimerait voir chez certains mâles de la maison."],
      effets: [{ tuer: { pop: 0.03 } }] },
    { id: "souris", actes: [2], poids: 1, unique: true, quand: { jour: [">=", 290] },
      textes: ["Une souris s’est installée dans le coin du bas, avec un nid de feuilles et des manières de locataire. Elle ne paie pas, ne pique pas, mange la cire : un faux-bourdon à moustaches."],
      effets: [{ ajouter: { cire: -0.1 } }] },
    { id: "mesange-hiver", actes: [2], poids: 1, unique: true, quand: { jour: [">=", 320] },
      textes: ["Une mésange tape à l’entrée et cueille chaque ouvrière qui sort voir. Elle a l’air ravie ; c’est sa saison, à elle aussi, et elle ne la reconnaît plus non plus."],
      effets: [{ tuer: { pop: 0.02 } }] },
    { id: "pilleuses-arrivent", actes: [2], poids: 2, unique: true, quand: { jour: [">=", 350] }, textes: [], choix: "pilleuses" },
    { id: "reine-faim", actes: [2], poids: 4, intervalle: [10, 20], quand: { reine: ["<", 0.3] },
      textes: ["La reine a faim et le fait savoir par voie hiérarchique. La voie hiérarchique, c’est toi."] },
    { id: "supersedure", actes: [2, 3], poids: 0,
      textes: ["La reine est morte. Les ouvrières nourrissent déjà de gelée trois larves ordinaires pour en faire des reines : un plan de succession, plus rapide qu’un conseil d’administration."],
      effets: [{ nouvelleReine: true }] },
    { id: "frelon-hiver", actes: [2], poids: 2, unique: true, quand: { jour: [">=", 300] },
      textes: ["Les frelons ne sont pas morts cet hiver : trop doux pour mourir, ils montent la garde devant l’entrée comme des vigiles qu’on n’a pas engagés."] },
    { id: "meteo-fausse", actes: [2], poids: 2, intervalle: [20, 40], quand: { achat: "meteo" },
      textes: ["L’abonnement météo annonce du froid pour demain. Il en annonçait déjà hier ; c’est devenu sa façon de dire bonjour."] },
    { id: "silence", actes: [2], poids: 3, intervalle: [8, 16], quand: { tout: [{ vu: "a2-silences" }, { drapeau: ["fauxBourdons", "gardes"] }] }, textes: [], effets: [{ sequence: "silences" }] },
    { id: "dehors", actes: [2], poids: 3, intervalle: [12, 24], quand: { drapeau: ["fauxBourdons", "expulses"] }, textes: [], effets: [{ sequence: "dehors" }] },
    { id: "froid-vrai", actes: [2], poids: 2, intervalle: [20, 40], quand: { jour: [">=", 300] }, pool: "frisson",
      effets: [{ clic: "frisson" }, { ajouter: { froid: 20 } }, { mod: { cle: "mBut", mul: 0, jours: 2 } }] },

    /* Acte 3 */
    { id: "vent-de-face", actes: [3], poids: 2, intervalle: [6, 12], quand: { drapeau: ["voie", "partir"] },
      textes: ["Vent de face toute la journée. On avance d’un kilomètre au prix de trois ; c’est l’inflation, en vol."],
      effets: [{ son: "vent" }, { mod: { cle: "coutEtape", mul: 1.1, jours: 2 } }] },
    { id: "pluie-route", actes: [3], poids: 2, intervalle: [6, 12], quand: { drapeau: ["voie", "partir"] },
      textes: ["Averse : la nuée s’abrite sous un panneau « Aire de repos, 2 km ». Pour une fois, on fait ce que dit le panneau."],
      effets: [{ son: "pluie" }] },
    { id: "guepe-siege", actes: [3], poids: 2, unique: true, quand: { drapeau: ["voie", "rester"] },
      textes: ["Une guêpe affamée rôde autour de la Chambre froide. Elle ne veut pas le miel ; elle veut le frais, comme tout le monde."] },
    { id: "siege-orage", actes: [3], poids: 2, intervalle: [10, 20], quand: { drapeau: ["voie", "rester"] },
      textes: ["Un orage fait tomber la température de dix degrés en une heure. Toute la ruche s’arrête de ventiler pour sentir passer ce froid qu’on n’a pas eu à fabriquer."],
      effets: [{ peindre: "pluie" }, { son: "pluie" }, { ajouter: { froid: 25 } }] },
    { id: "siege-coup-de-chaud", actes: [3], poids: 2, intervalle: [12, 24], quand: { drapeau: ["voie", "rester"] },
      textes: ["Trente et un degrés dehors : la Chambre froide perd en un après-midi ce qu’elle avait gagné en trois jours. On repart de plus bas ; c’est la spécialité de la maison."],
      effets: [{ peindre: "canicule" }, { ajouter: { froid: -30 } }] },
    { id: "siege-bourdon-panique", actes: [3], poids: 1, unique: true, quand: { tout: [{ drapeau: ["voie", "rester"] }, { etape: [">=", 1] }] },
      textes: ["Le bourdon s’est réveillé en sursaut et a foncé dans la Chambre froide en vrombissant. Dix minutes de panique, deux rangées de gouttes renversées, et des excuses en grave."],
      effets: [{ ajouter: { froid: -8 } }] },
    { id: "siege-porteuses-record", actes: [3], poids: 2, intervalle: [15, 30], quand: { drapeau: ["voie", "rester"] },
      textes: ["Les porteuses d’eau battent leur record : des centaines d’allers-retours à la gouttière avant midi. La Chambre froide gagne un degré, la direction gagne un indicateur."],
      effets: [{ mod: { cle: "froidClic", mul: 1.3, jours: 3 } }] },
    { id: "siege-renfort", actes: [3], poids: 1, unique: true, quand: { tout: [{ drapeau: ["voie", "rester"] }, { etape: [">=", 2] }] },
      textes: ["La filiale du garage envoie trois cents ouvrières en renfort, sans qu’on ait rien demandé. Elles ont entendu parler du froid : la réputation, ça voyage."],
      effets: [{ ajouter: { pop: 300 } }] },
    { id: "siege-pot-tremble", actes: [3], poids: 2, unique: true, quand: { tout: [{ drapeau: ["voie", "rester"] }, { etape: [">=", 4] }] },
      textes: ["Un coup de vent a fait trembler le pot sur la fenêtre, sans le renverser. Toute la colonie a mis une heure à s’en remettre."] }
  ],

  /* ───────── AMÉLIORATIONS (40) ─────────
     Visible quand `quand` est vrai ou quand un effet l’a débloquée. Coûts indicatifs (RU_EQUILIBRE du moteur). */
  ameliorations: [
    /* Été */
    { id: "ponte", nom: "Ponte", groupe: "ete", cout: { miel: 10 }, max: 1, quand: { miel: [">=", 5] },
      effets: [{ mod: { cle: "ponteMax", add: 50 } }],
      desc: "La reine consent à pondre. Elle facture en gelée royale, et elle ne fait pas de devis." },
    { id: "alveole", nom: "Alvéole", groupe: "ete", cout: { miel: 15 }, raison: 1.12, quand: { achat: "ponte" },
      effets: [{ mod: { cle: "places", add: 25 } }, { mod: { cle: "mielMax", add: 60 } }],
      desc: "Six côtés, pas un millimètre perdu. Les architectes humains en rêvent ; les nôtres meurent avant d’avoir pu s’en vanter." },
    { id: "receptrices", nom: "Réceptrices", groupe: "ete", cout: { miel: 40 }, raison: 1.25, quand: { achat: "ponte" },
      effets: [{ mod: { cle: "mTrans", mul: 1.5 } }],
      desc: "Elles prennent le nectar des butineuses de bouche à bouche et le passent à la suivante. Une chaîne de montage, sans les pauses." },
    { id: "tablettes-cire", nom: "Tablettes de cire", groupe: "ete", cout: { miel: 120 }, max: 1, quand: { pop: [">=", 200] },
      effets: [{ mod: { cle: "mCire", fixe: 1 } }],
      desc: "Huit grammes de miel pour un gramme de cire : les murs coûtent plus cher que ce qu’on mettra dedans. Comme partout." },
    { id: "danse-localisation", nom: "Danse de localisation", groupe: "ete", cout: { miel: 400 }, max: 1,
      effets: [{ mod: { cle: "mBut", mul: 2 } }, { catalogue: true }],
      desc: "Une butineuse rentre, se trémousse sur le rayon, et quatre cents collègues savent où aller. Les humains appellent ça une réunion et y passent la matinée." },
    { id: "faux-bourdon", nom: "Faux-bourdon", groupe: "ete", cout: { miel: 60 }, raison: 1.15, quand: { tout: [{ achat: "tablettes-cire" }, { jour: [">=", 60] }] },
      effets: [{ ajouter: { fb: 1 } }],
      desc: "Ne butine pas, ne bâtit pas, ne pique pas. Il mange, il dort, il attend l’amour ; on a tous un cousin comme ça." },
    { id: "nourrisseuse", nom: "Nourrisseuse de reine", groupe: "ete", cout: { miel: 900 }, max: 1,
      effets: [{ mod: { cle: "ponteMax", add: 450 } }, { mod: { cle: "mPonte", mul: 1.5 } }, { mod: { cle: "reineSante", add: 0.2 } }],
      desc: "Une équipe qui mâche, régurgite et sert. Dans la ruche, on appelle ça un poste de confiance ; ailleurs, un stage." },
    { id: "gardienne", nom: "Gardiennes", groupe: "ete", cout: { miel: 300 }, max: 1,
      effets: [{ curseur: "garde" }],
      desc: "Elle renifle tout le monde à l’entrée et ne laisse passer que les têtes connues. La ruche a inventé le videur bien avant la boîte de nuit." },
    { id: "piege-frelon", nom: "Piège à frelon", groupe: "ete", cout: { miel: 3000, cire: 100 }, max: 1,
      effets: [{ mod: { cle: "frelons", mul: 0.4 } }],
      desc: "Une bouteille de bière coupée en deux par l’humain. Les frelons y entrent pour boire et n’en ressortent pas ; il y a de pires façons de finir." },
    { id: "vols-orientation", nom: "Vols d’orientation", groupe: "ete", cout: { miel: 1500 }, max: 1,
      effets: [{ mod: { cle: "orientation", add: 0.08 } }, { mod: { cle: "mBut", mul: 1.2 } }],
      desc: "Avant de butiner, les jeunes font des boucles devant l’entrée pour apprendre la maison par cœur. La meilleure intégration du monde, et elle dure dix minutes." },
    { id: "propolis", nom: "Propolis", groupe: "ete", cout: { miel: 2500 }, max: 1, quand: { jour: [">=", 90] },
      effets: [{ mod: { cle: "maladies", mul: 0.5 } }],
      desc: "De la résine de bourgeons, mâchée et collée dans les fentes. Antiseptique, isolante, gratuite : personne ne la brevette, puisque personne ne l’a inventée." },
    { id: "seminaire", nom: "Séminaire de cohésion", groupe: "ete", cout: { miel: 5000 }, max: 1,
      effets: [{ mod: { cle: "morts", mul: 0.97 } }, { mod: { cle: "chants", add: 5 } }],
      desc: "Personne ne sait ce qui s’y dit. Personne n’en revient changé, et c’est tout l’intérêt." },
    { id: "meteo", nom: "Abonnement météo", groupe: "ete", cout: { miel: 4000 }, max: 1, quand: { jour: [">=", 40] },
      effets: [{ mod: { cle: "meteo", fixe: 0.5 } }],
      desc: "Prévisions à sept jours, justes une fois sur deux. Comme une pièce de monnaie, avec un abonnement." },

    /* Choix de 1 % : exploratrices (danse suivie) */
    { id: "eclaireuses", nom: "Éclaireuses", groupe: "ete", cout: { miel: 600 }, max: 1,
      effets: [{ mod: { cle: "mBut", mul: 1.3 } }, { mod: { cle: "dansesSecretes", mul: 1.5 } }],
      desc: "Des ouvrières payées à ne rien rapporter la plupart du temps, pour trouver ce que personne ne cherche. La recherche et développement, avec des ailes." },
    { id: "champs-lointains", nom: "Champs lointains", groupe: "ete", cout: { miel: 8000 }, max: 1, quand: { achat: "eclaireuses" },
      effets: [{ mod: { cle: "mBut", mul: 1.4 } }, { mod: { cle: "morts", mul: 1.05 } }, { debloquer: ["chataignier", "lavande", "sarrasin"] }],
      desc: "Les butineuses poussent jusqu’à cinq kilomètres. Elles reviennent plus usées, plus riches, et avec des histoires que personne ne croit." },
    { id: "langage-danses", nom: "Langage des danses", groupe: "hiver", cout: { miel: 60000 }, max: 1, quand: { tout: [{ achat: "eclaireuses" }, { acte: 2 }] },
      effets: [{ mod: { cle: "sortie", mul: 1.5 } }, { mod: { cle: "dansesSecretes", mul: 1.5 } }],
      desc: "Les danseuses précisent, les suiveuses comprennent mieux. Une réunion où tout le monde a écouté : on frôle le miracle." },

    /* Choix de 1 % : casanières (danse ignorée) */
    { id: "rayon-serre", nom: "Rayon serré", groupe: "ete", cout: { miel: 600 }, max: 1,
      effets: [{ mod: { cle: "mMielMax", mul: 1.5 } }, { mod: { cle: "mTrans", mul: 1.25 } }],
      desc: "On stocke serré, on bouge peu, on ne gaspille rien. La sagesse des grands-mères, appliquée par des abeilles qui n’en auront jamais." },
    { id: "garde-rapprochee", nom: "Garde rapprochée", groupe: "ete", cout: { miel: 8000 }, max: 1, quand: { achat: "rayon-serre" },
      effets: [{ mod: { cle: "defense", mul: 1.5 } }],
      desc: "Effectifs doublés à l’entrée, contrôle des odeurs, aucune exception. Rien n’entre, ce qui a ses avantages et quelques inconvénients." },
    { id: "economie-domestique", nom: "Économie domestique", groupe: "hiver", cout: { miel: 60000 }, max: 1, quand: { tout: [{ achat: "rayon-serre" }, { acte: 2 }] },
      effets: [{ mod: { cle: "consoHiver", mul: 0.8 } }],
      desc: "On mange moins, on dort plus, on chauffe au strict nécessaire. La sobriété, sans le discours qui va avec." },

    /* Nuée */
    { id: "colonie-satellite", nom: "Colonie satellite", groupe: "nuee", cout: { miel: 20000 }, raison: 2.5, max: 3,
      effets: [{ mod: { cle: "prod", mul: 1.25 } }],
      desc: "Une filiale dans le tilleul d’à côté, avec sa propre reine et ses propres problèmes. Elle envoie des nouvelles, pour l’instant." },
    { id: "hausse", nom: "Hausse", groupe: "nuee", cout: { miel: 15000, cire: 1500 }, max: 1,
      effets: [{ mod: { cle: "mMielMax", mul: 3 } }],
      desc: "Un étage de plus au-dessus du rayon. C’est celui que l’humain vient vider l’été, mais on fait comme si on ne savait pas." },
    { id: "etancheite", nom: "Étanchéité", groupe: "nuee", cout: { miel: 60000 }, max: 1,
      effets: [{ mod: { cle: "pertesHiver", mul: 0.8 } }],
      desc: "Propolis dans chaque interstice, courants d’air bouchés. On prépare l’hiver comme si on savait encore à quoi il ressemble." },
    { id: "ventilation", nom: "Ventilation", groupe: "nuee", cout: { miel: 40000 }, max: 1, quand: { vu: "a1-essaimage" },
      effets: [{ mod: { cle: "mTrans", mul: 2 } }],
      desc: "Des ouvrières battent des ailes à l’entrée pour sécher le nectar et rafraîchir les couloirs. La climatisation sans prise ; ne le dis pas aux humains, ils voudraient la breveter." },
    { id: "catalogue", nom: "Catalogue des fleurs", groupe: "nuee", cout: { miel: 8000 }, max: 1, quand: { achat: "danse-localisation" },
      effets: [{ catalogue: true }],
      desc: "Une page par fleur, une fenêtre de floraison par page. Tout est à jour, ce qui ne durera pas." },
    { id: "fumee", nom: "Fumée anti-humain", groupe: "nuee", cout: { miel: 50000 }, max: 1,
      effets: [{ mod: { cle: "pertesHumain", mul: 0 } }],
      desc: "La fumée masque l’alarme : plus personne ne panique, tout le monde se gave. Les humains appellent ça calmer une ruche ; chez eux, ça s’appelle un pot de départ." },
    { id: "gelee-royale", nom: "Réserves de gelée royale", groupe: "nuee", cout: { miel: 80000 }, max: 1,
      effets: [{ mod: { cle: "reineSante", add: 0.3 } }, { mod: { cle: "reinePlancher", fixe: 0.3 } }],
      desc: "Des réserves de gelée pour Sa Majesté, en cas de disette. Les ouvrières n’y ont pas droit, mais elles ont le droit de la fabriquer." },

    /* Hiver */
    { id: "abeilles-hiver", nom: "Abeilles d’hiver", groupe: "hiver", cout: { miel: 90000 }, max: 1,
      effets: [{ mod: { cle: "vieHiver", add: 80 } }],
      desc: "Les ouvrières nées en automne vivent six mois au lieu de six semaines. Plus de temps pour vivre ; surtout plus de temps pour y penser." },
    { id: "grappe", nom: "Grappe d’hiver", groupe: "hiver", cout: { miel: 120000 }, max: 1,
      effets: [{ mod: { cle: "consoHiver", mul: 0.7 } }],
      desc: "La colonie se serre en boule autour de la reine et se relaie au bord, où il fait froid. Une boule qui respire, où personne n’est au chaud très longtemps." },
    { id: "frisson", nom: "Frisson", groupe: "hiver", cout: { miel: 60000 }, max: 1,
      effets: [{ mod: { cle: "mClic", mul: 2 } }],
      desc: "Débrayer les muscles du vol et les faire trembler sur place : de la chaleur sans bouger d’un millimètre. Le seul sport où l’on gagne en restant immobile." },
    { id: "sortie", nom: "Sortie par temps doux", groupe: "hiver", cout: { miel: 0 }, max: 1,
      effets: [{ clic: "sortie" }],
      desc: "Les jours doux, on sort voir s’il y a quelque chose. Il n’y a souvent rien, mais on ne le sait qu’en sortant." },
    { id: "memoire-fleurs", nom: "Mémoire des fleurs", groupe: "hiver", cout: { miel: 150000 }, max: 1,
      effets: [{ mod: { cle: "sortie", mul: 1.3 } }],
      desc: "Savoir quand fleurit chaque plante. Ou, plus exactement, quand elle fleurissait." },
    { id: "routes", nom: "Mémorisation des routes", groupe: "hiver", cout: { miel: 300000 }, max: 1, quand: { drapeau: ["voie", "partir"] },
      effets: [{ mod: { cle: "coutEtape", mul: 0.75 } }],
      desc: "Les mâles connaissent un chemin vers le nord, curieusement précis pour des gens qui ne sortent que pour flirter." },
    { id: "vent", nom: "Cartographie du vent", groupe: "hiver", cout: { miel: 450000 }, max: 1, quand: { drapeau: ["voie", "partir"] },
      effets: [{ mod: { cle: "pertesVol", mul: 0.7 } }],
      desc: "Lire le vent, partir quand il pousse dans le bon sens. Le seul cadeau gratuit du voyage, et il ne prévient pas." },
    { id: "chambre-froide", nom: "Chambre froide", groupe: "hiver", cout: { miel: 400000, cire: 30000 }, max: 1,
      effets: [{ clic: "ventiler" }, { mod: { cle: "froidClic", fixe: 0.5 } }],
      desc: "Une cellule vide où des ventileuses battent des ailes nuit et jour autour de gouttes d’eau. Elle se souviendra de janvier pour tout le monde." },
    { id: "porteuses-eau", nom: "Porteuses d’eau", groupe: "hiver", cout: { miel: 250000 }, max: 1, quand: { drapeau: ["voie", "rester"] },
      effets: [{ mod: { cle: "froidClic", mul: 2 } }],
      desc: "Elles rapportent des gouttes de la gouttière et les étalent sur le rayon pour que l’air les boive. Le froid, c’est de la sueur bien organisée." },

    /* Acte 3 */
    { id: "grappe-volante", nom: "Grappe volante", groupe: "traversee", cout: { miel: 200000 }, max: 1,
      effets: [{ mod: { cle: "coutEtape", mul: 0.8 } }],
      desc: "On vole serrées, les plus fatiguées au milieu, les plus têtues devant. Moins élégant qu’un vol d’oies, mais les oies ont un coach." },
    { id: "arche", nom: "L’Arche", groupe: "siege", cout: { miel: 180000 }, max: 1,
      effets: [{ mod: { cle: "chants", add: 10 } }, { mod: { cle: "froidPerte", mul: 0.85 } }],
      desc: "Laisser entrer ceux qui n’ont plus de maison. Ils ne paient pas, ils ne butinent pas, et la maison est plus vivante qu’avant." },
    { id: "cire-isolante", nom: "Cire isolante", groupe: "siege", cout: { cire: 60000 }, max: 1,
      effets: [{ mod: { cle: "froidPerte", mul: 0.6 } }],
      desc: "Doubler les murs de cire pour que le froid fabriqué ne s’échappe pas. On n’avait jamais isolé pour garder le froid ; on apprend à l’envers." },

    /* Partout */
    { id: "plan-2050", nom: "Plan Ruche 2050", groupe: "nuee", cout: { miel: 1000000 }, max: 1, quand: { miel: [">=", 500000] },
      effets: [{ mod: { cle: "chants", add: 10 } }],
      desc: "Un document stratégique de deux cents pages, sans un seul verbe au présent." },
    { id: "reclamations", nom: "Bureau des réclamations", groupe: "ete", cout: { miel: 0 }, max: 0, cache: true,
      effets: [],
      desc: "Un guichet dans un coin du rayon. Personne n’y travaille, personne n’y répond, et il est toujours ouvert." }
  ],

  /* ───────── FLEURS (24 au catalogue, la Dernière Fleur, 5 champs secrets) ─────────
     fenetre : jours de l’année (1 = 1er mars ; négatif = février). Le moteur décale et rétrécit les fenêtres à l’acte 2.
     sprite : rang dans la planche ru-fleurs-catalogue (1–24) ; les fleurs secrètes et la pulsatille ont leurs propres sprites. */
  fleurs: [
    { id: "saule", nom: "Saule marsault", fenetre: [-10, 25], nectar: 0.6, pollen: 1, cout: 0, sprite: 1, effet: { mod: { cle: "mPonte", mul: 1.2 } },
      desc: "Le premier buffet de l’année, ouvert avant que les autres aient fini de dormir." },
    { id: "crocus", nom: "Crocus", fenetre: [-20, 5], nectar: 0.3, pollen: 0.6, cout: 200, sprite: 2,
      desc: "Il fleurit sur la neige, quand il y en a. Ces temps-ci, il fleurit sur rien." },
    { id: "amandier", nom: "Amandier", fenetre: [-25, 5], nectar: 1, pollen: 0.8, cout: 400, sprite: 3, gel: 3,
      desc: "Il mise tout sur février, chaque année. Un tempérament de joueur, avec les résultats qui vont avec." },
    { id: "pissenlit", nom: "Pissenlit", fenetre: [10, 70], nectar: 0.8, pollen: 0.8, cout: 0, sprite: 4,
      desc: "Partout, gratuit, méprisé : le meilleur employé de la prairie, et personne ne lui a jamais dit merci." },
    { id: "cerisier", nom: "Cerisier", fenetre: [25, 45], nectar: 1.2, pollen: 0.7, cout: 300, sprite: 5, froid: 800,
      desc: "Il fleurit deux semaines, tout le monde le photographie, personne ne le regarde. Le destin des célébrités." },
    { id: "colza", nom: "Colza", fenetre: [40, 70], nectar: 2, pollen: 0.8, cout: 1500, sprite: 6, effet: { mod: { cle: "chants", add: -2 } },
      desc: "Des hectares d’une seule fleur : le menu unique. Copieux, rapide, et tout a le même goût." },
    { id: "pommier", nom: "Pommier", fenetre: [50, 70], nectar: 1.2, pollen: 0.7, cout: 800, sprite: 7, froid: 1000,
      desc: "Il lui faut son quota de froid pour fleurir, sinon il boude. Célèbre pour une histoire de connaissance qui a mal tourné." },
    { id: "coquelicot", nom: "Coquelicot", fenetre: [80, 110], nectar: 0, pollen: 1, cout: 500, sprite: 8,
      desc: "Pas une goutte de nectar. Il vit de son physique." },
    { id: "robinier", nom: "Robinier", fenetre: [70, 85], nectar: 2.5, pollen: 0.3, cout: 4000, sprite: 9,
      desc: "Le fameux miel d’acacia, qui n’est pas de l’acacia. On a renoncé à corriger les humains, ils aiment trop l’étiquette." },
    { id: "trefle", nom: "Trèfle blanc", fenetre: [60, 180], nectar: 1, pollen: 0.6, cout: 1000, sprite: 10,
      desc: "Modeste, increvable, ouvert tout l’été. Le genre de collègue qu’on remarque le jour où il part." },
    { id: "bourrache", nom: "Bourrache", fenetre: [90, 200], nectar: 1.1, pollen: 0.5, cout: 2500, sprite: 11, effet: { mod: { cle: "mBut", mul: 1.05 } },
      desc: "Elle refait son nectar en quelques minutes. Si toutes les fleurs avaient ce sens du service, on n’aurait jamais besoin de danser." },
    { id: "phacelie", nom: "Phacélie", fenetre: [80, 150], nectar: 1.5, pollen: 0.9, cout: 3000, sprite: 12,
      desc: "Semée par les humains pour s’excuser. Excuses acceptées." },
    { id: "tilleul", nom: "Tilleul", fenetre: [100, 120], nectar: 3, pollen: 0.4, cout: 6000, sprite: 13,
      desc: "Trois semaines de fête, un parfum qui tient jusqu’au rayon. On en reparle tout l’hiver, comme des vacances." },
    { id: "chataignier", nom: "Châtaignier", fenetre: [110, 130], nectar: 1.8, pollen: 1, cout: 7000, sprite: 14,
      desc: "Un miel sombre et amer. L’humour noir des arbres." },
    { id: "ronce", nom: "Ronce", fenetre: [100, 160], nectar: 1.2, pollen: 0.6, cout: 2000, sprite: 15,
      desc: "Elle griffe, elle nourrit, elle recommence. Une relation compliquée, mais durable." },
    { id: "lavande", nom: "Lavande", fenetre: [120, 170], nectar: 2, pollen: 0.4, cout: 9000, sprite: 16,
      desc: "Un miel qui sent la Provence, et un champ qui sent l’adoucissant. On ne choisit pas ses voisins de rayon." },
    { id: "tournesol", nom: "Tournesol", fenetre: [130, 175], nectar: 0.4, pollen: 0.7, cout: 3000, sprite: 17,
      desc: "Les variétés récentes ne font presque plus de nectar. Belles, inutiles, photographiées : un influenceur." },
    { id: "sarrasin", nom: "Sarrasin", fenetre: [140, 175], nectar: 1.6, pollen: 0.5, cout: 8000, sprite: 18,
      desc: "Un miel noir, épais, qui a du caractère. Les humains le trouvent fort ; c’est qu’ils n’ont jamais goûté le reste." },
    { id: "bruyere", nom: "Bruyère", fenetre: [180, 230], nectar: 1.4, pollen: 0.6, cout: 10000, sprite: 19,
      desc: "Elle fleurit quand l’été s’en va, sur des landes où personne ne s’arrête. Une fleur pour les gens qui n’ont pas besoin qu’on les voie." },
    { id: "lierre", nom: "Lierre", fenetre: [200, 260], nectar: 1.5, pollen: 1, cout: 12000, sprite: 20,
      desc: "La dernière fleur de l’année, celle qui fleurit quand plus personne n’y croit. On l’aime pour ça." },
    { id: "mahonia", nom: "Mahonia", fenetre: [300, 340], nectar: 0.7, pollen: 0.6, cout: 15000, sprite: 21,
      desc: "Des grappes jaunes en plein hiver, dans les jardins des gens qui aiment les plantes qui piquent. On s’entend bien." },
    { id: "hellebore", nom: "Hellébore", fenetre: [300, 360], nectar: 0.3, pollen: 0.4, cout: 15000, sprite: 22,
      desc: "La rose de Noël, ponctuelle même quand Noël ne l’est plus." },
    { id: "plastique", nom: "Fleur en plastique", fenetre: [1, 360], nectar: 0, pollen: 0, cout: 1, sprite: 23,
      desc: "Ne fane jamais, ne nourrit jamais. On a refait le test plusieurs fois, par principe." },
    { id: "rond-point", nom: "Rond-point fleuri", fenetre: [100, 200], nectar: 0.1, pollen: 0.1, cout: 100, sprite: 24,
      desc: "Bégonias municipaux : une composition magnifique, sans nectar, financée par la commune." },
    { id: "pulsatille", nom: "Pulsatille", fenetre: [-15, 15], nectar: 1.2, pollen: 1, cout: 5000, sprite: "pulsatille", froid: 1000, catalogue: false,
      desc: "Violette, duveteuse, parfaitement à l’heure. Elle fleurit quand l’hiver a vraiment eu lieu, ce qui devient un luxe." },
    { id: "sainfoin", nom: "Sainfoin", fenetre: [60, 160], nectar: 2.2, pollen: 0.6, cout: 0, sprite: "secret-1", catalogue: false, secret: true,
      desc: "Rose, haut, généreux comme pas deux. Le meilleur miel de la région, et plus personne pour l’étiqueter." },
    { id: "melilot", nom: "Mélilot", fenetre: [70, 170], nectar: 2, pollen: 0.5, cout: 0, sprite: "secret-2", catalogue: false, secret: true,
      desc: "Jaune, sucré, sentant le foin coupé. Il pousse le long des voies ferrées mortes, comme pour retenir les trains." },
    { id: "bleuet", nom: "Bleuet", fenetre: [70, 130], nectar: 1.5, pollen: 0.7, cout: 0, sprite: "secret-3", catalogue: false, secret: true,
      desc: "Il avait disparu des blés. Les blés ont disparu des champs ; il est revenu, poli, comme s’il n’était jamais parti." },
    { id: "viperine", nom: "Vipérine", fenetre: [80, 200], nectar: 2, pollen: 0.8, cout: 0, sprite: "secret-4", catalogue: false, secret: true,
      desc: "Bleue à faire mal aux yeux, sur des cailloux où rien d’autre ne tient. Elle refait du nectar toute la journée, par simple entêtement." },
    { id: "tilleul-lavoir", nom: "Tilleul du lavoir", fenetre: [95, 125], nectar: 3, pollen: 0.4, cout: 0, sprite: "secret-5", catalogue: false, secret: true,
      desc: "Un vieux tilleul que personne n’a planté exprès. Ses fleurs sentent l’été d’il y a longtemps." }
  ],

  /* ───────── NOTES EN MARGE : le Vieux (voix « marge », italique), à partir de son arrivée ───────── */
  marges: {
    "a1-fauxbourdons": "Ne fais pas attention à moi. Je compte, c’est tout.",
    "pause-fb": "On va écouter. Les ruches parlent, là-haut ; il suffit d’être assez nombreux pour les entendre.",
    "a1-frelon": "Il n’y en avait pas, avant. Ils sont arrivés dans une caisse, de très loin ; on ne choisit pas ses voisins.",
    "humain-visite": "Celui-là écrit tout dans son carnet. Il ne comprend pas ce qu’il écrit, mais il écrit ; c’est déjà plus que les autres.",
    "humain-sirop": "Le sucre des humains n’a pas de saison. C’est ce qui le rend si pratique, et si triste.",
    "tracteur": "Ne compte pas celles-là avec les autres. Elles ne sont pas mortes de la vie ; ça ne va pas dans la même colonne.",
    "tondeuse": "Il tond le trèfle et achète des fleurs en plastique. Les humains ont un rapport compliqué au jardin.",
    "lavande": "Va voir la lavande. Ce genre de champ, on n’en trouve pas deux fois.",
    "vieux-tilleul": "Dix jours. Je ne dis rien, je note.",
    "a1-essaimage": "Elle est partie vers le chêne ; elle écrira. Elle écrit toujours, jusqu’au jour où non.",
    "chant-reines": "Celle qui chante le plus fort n’est pas celle qui gagne. Retiens ça, ça servira ailleurs.",
    "sphinx": "Il vient du sud, de très loin, et il arrive plus tôt chaque année. Lui aussi, je le note.",
    "a1-plansocial": "Chaque année, on sait, et chaque année on revient. Tu ne nous dois rien.",
    "a2-automne": "Trop tôt. Je l’ai dit au tilleul, en juin ; il ne m’a pas écouté.",
    "canicule-automne": "Le lierre est perdu. Moi aussi, un peu.",
    "noisetier": "Vingt-trois, puis vingt et un. Les chiffres reculent, maintenant.",
    "a2-hivertiede": "Onze. Il en faudrait mille.",
    "vol-proprete": "Laisse-les. Trois semaines, c’est long, même pour une abeille d’hiver.",
    "faux-printemps": "Ne te réjouis pas. Ou si : réjouis-toi, mais garde du miel.",
    "gel": "Je ne te l’avais pas dit. J’aurais dû.",
    "a2-silences": "J’y étais, au rassemblement : on était peu. On a fait comme si.",
    "pilleuses-arrivent": "Elles viennent du Talus. Je reconnais l’odeur ; c’était une bonne maison.",
    "ruche-morte": "C’était le Cimetière. Prends le miel ; elles auraient voulu, ou elles s’en fichent, ce qui revient au même.",
    "souris": "Elle restera jusqu’au printemps. Si printemps il y a ; dis-lui de ne pas trop s’installer.",
    "meteo-fausse": "Moi, je ne prévois rien, je compte. C’est moins vendeur, mais c’est juste.",
    "a2-reinenuee": "Les deux réponses sont mauvaises. C’est à ça qu’on reconnaît les vraies questions.",
    "supersedure": "La reine est morte, vive la reine. On dit ça depuis toujours, et ça n’a jamais consolé personne.",
    "a2-depart": "Vers le nord, il y a un endroit où l’air froid coule la nuit et reste au fond. Je le sais ; ne me demande pas comment.",
    "a2-hiverquidure": "Quarante. Il en faudrait mille, et on recule une nuit sur deux.",
    "a3-traversee": "Suis le vent. Ce n’est pas un plan ; c’est mieux, c’est une direction.",
    "t1-verger": "J’ai dormi ici, une fois. Les mâles ne butinent pas ; on ne va pas commencer maintenant.",
    "t2-ville": "Ne regarde pas trop. Ils n’ont jamais beaucoup regardé, eux non plus.",
    "t3-route": "Prends les fleurs du bord. Quelqu’un les a semées pour nous, il y a longtemps ; c’était peut-être le seul.",
    "t4-serres": "Plus que la montée. Je suis fatigué ; c’est nouveau, et ce n’est pas désagréable.",
    "a3-cratere": "Mille. On y est presque.",
    "siege-orage": "Celle-là, je la compte double : elle n’a rien coûté.",
    "siege-coup-de-chaud": "Trente de moins. Je les avais comptées, je les décompte ; c’est le métier.",
    "a3-siege": "Fabriquer l’hiver. Personne n’a jamais fait ça ; personne n’en avait jamais eu besoin.",
    "s1-arche": "Laisse-le sous la ruche. Les bourdons ronflent, mais ils ne mentent pas.",
    "s2-mesange": "Elle a appris ce truc l’hiver dernier. Les mésanges apprennent ; c’est pour ça qu’on les déteste.",
    "s3-sphinx": "Laisse-le. Même lui a froid de ne pas avoir froid.",
    "s4-maison": "Il l’a plantée avant de partir. Il savait, je crois ; ils savaient presque tous, à la fin.",
    "a3-chambre": "Mille. Tu l’as fait toi-même ; je n’aurais pas cru.",
    "a3-fleur": "Fais ce que tu veux. Je ne compte plus."
  },

  /* Après la fin secrète (héritage « zone ») : ces notes remplacent les marges du même nom, signées. */
  margesZone: {
    "a1-jour1": "Te revoilà. Cette fois, on ne fait plus semblant : c’est nous qui racontons. — nous",
    "a1-danse": "Suis-la ou pas, on sera là quand même. Mais suis-la. — nous",
    "a1-fauxbourdons": "Le Vieux est revenu. Ne demande pas comment ; il revient toujours. — nous",
    "pause-fb": "Le rassemblement, c’est nous. Tu peux venir voir, de loin. — nous",
    "a1-essaimage": "Elle écrira. On te le dira quand elle cessera ; on te doit bien ça. — nous",
    "a1-plansocial": "Ton choix. On a déjà dormi dehors, on sait faire. — nous",
    "a2-hivertiede": "Le nombre, en haut. Tu sais ce que c’est, maintenant ; regarde-le monter, ou pas. — nous",
    "a2-silences": "On n’a pas de bonnes nouvelles. On te les donne quand même, c’est notre métier. — nous",
    "a2-depart": "Les deux chemins mènent à la fleur. Ce n’est pas pareil d’y arriver. — nous",
    "a3-cratere": "Mille, encore. On ne s’en lasse pas. — nous",
    "a3-chambre": "Mille, encore, fabriqué main. On ne s’en lasse pas. — nous",
    "a3-fleur": "On ne dira rien. Tu sais déjà. — nous"
  },

  /* ───────── RÉVÉLATIONS (jouées dans l’ordre après le choix de 99 %, celles dont la condition est vraie) ───────── */
  revelations: [
    { id: "r-nous", recolore: "pause-fb", textes: [
      { t: "Il est temps qu’on se présente : la voix du journal, depuis le jour 1, c’était nous, les bouches inutiles.", voix: "nous" },
      { t: "Tu croyais qu’on allait au rassemblement pour draguer. On y allait aussi pour écouter : c’est là-haut que les ruches se racontent, et c’est de là que venaient toutes tes nouvelles.", voix: "nous" }
    ] },
    { id: "r-froid", recolore: "a1-jour1", textes: [
      { t: "Le nombre que tu prenais pour un bug, c’était le compte des heures de froid : il en faut mille pour que le printemps se souvienne de venir.", voix: "nous" },
      { t: "L’hiver d’avant ton premier jour n’en avait donné que sept cent quatorze. Tu as vu le problème dès la première minute, et tu as ri ; nous aussi.", voix: "nous" }
    ] },
    { id: "r-gardes", recolore: "a1-plansocial", quand: { drapeau: ["fauxBourdons", "gardes"] }, textes: [
      { t: "Tu as gardé les nôtres cet hiver. Ils couvaient tes larves quand il faisait froid et adoucissaient les pertes quand il faisait faux.", voix: "nous" },
      { t: "On a tenu les comptes : {pct} % de ta survie, sans facture. Ce que tu appelais « ne produit rien », c’était ça.", voix: "nous" }
    ] },
    { id: "r-expulses", recolore: "a1-plansocial", quand: { drapeau: ["fauxBourdons", "expulses"] }, textes: [
      { t: "Tu nous as mis dehors au jour {j}. On ne t’en veut pas : les odeurs que tu suivais jusqu’ici, c’était nous, et ça ne demandait pas d’être à l’intérieur.", voix: "nous" }
    ] },
    { id: "r-vieux", recolore: "a1-fauxbourdons", quand: { vu: "a1-fauxbourdons" }, textes: [
      { t: "Les notes en marge, c’était le Vieux. Il comptait les heures de froid pour vous, chaque nuit, depuis bien avant ton premier jour ; c’est pour ça qu’il était si vieux.", voix: "nous" }
    ] },
    { id: "r-zone", recolore: "a1-danse",
      quand: { tout: [{ drapeau: ["danse", "suivie"] }, { drapeau: ["fauxBourdons", "gardes"] }, { champs: [">=", 4] }, { drapeau: ["fleur", "epargnee"] }] },
      textes: [
        { t: "Chaque printemps, des faux-bourdons qui ne se sont jamais vus se retrouvent au même endroit du ciel, depuis des décennies. Personne ne sait comment ; nous, si : nous sommes cet endroit.", voix: "nous" }
      ] }
  ],

  /* ───────── FINS (la première dont la condition est vraie l’emporte : la secrète d’abord) ───────── */
  fins: [
    { id: "zone", nom: "La Zone",
      quand: { tout: [{ drapeau: ["danse", "suivie"] }, { drapeau: ["fauxBourdons", "gardes"] }, { champs: [">=", 4] }, { drapeau: ["fleur", "epargnee"] }] },
      scenes: [
        "La pulsatille passe en graines, et la reine meurt le lendemain, en poste ; pour une fois, la formule est juste.",
        "Une jeune reine naît de la dernière cellule. Pour son vol nuptial, elle monte droit jusqu’à un endroit du ciel que rien ne distingue des autres ; il y a du monde.",
        "Des mâles de toutes les ruches qui restent, et d’autres, plus anciens, qu’on ne voit pas mais qu’on entend. Elle rentre au soir avec de quoi pondre pendant cinq ans."
      ],
      epilogue: [
        { t: "Voilà. Tu sais ce qu’on est, maintenant : un coin de ciel au-dessus d’un lavoir, qui se souvient pour celles qui vivent six semaines.", voix: "nous" },
        { t: "On était là avant ton premier jour, on sera là après ton dernier. On n’a jamais rien produit, c’est vrai ; on a gardé le fil.", voix: "nous" },
        { t: "Reviens au printemps. On te racontera la suite, avec le même talent et à peu près la même modestie.", voix: "nous" }
      ],
      variantes: {
        partir: "Le cratère fleurit au dernier jour de neige. Le Vieux est enterré sous la première pulsatille, ce qui ne veut rien dire pour une abeille, et tout pour nous.",
        rester: "Le jardin s’est mis à l’heure de la Chambre froide. Le Vieux repose à la porte, là où il comptait ; on a laissé sa place libre."
      },
      heritage: { id: "zone", nom: "Mémoire de la Zone", desc: "Dès le jour 1, les notes en marge sont signées, et on en dit un peu plus.", effets: [{ drapeau: { zone: "oui" } }] },
      accueil: {
        gardes: { t: "Re-bonjour. Tu sais qui on est, maintenant : on va pouvoir arrêter de faire semblant de ne servir à rien, ou presque.", voix: "nous" },
        expulses: { t: "Re-bonjour. Tu sais qui on est ; ça n’empêche pas de nous remettre dehors en septembre, mais ça change la manière.", voix: "nous" }
      },
      carnet: { silhouette: "Un coin de ciel vide, et pourtant." } },

    { id: "cratere", nom: "Le Cratère", quand: { tout: [{ drapeau: ["voie", "partir"] }, { drapeau: ["fleur", "epargnee"] }] },
      scenes: [
        "Les graines de la pulsatille s’envolent au-dessus du cratère, une centaine de petites plumes argentées qui ne savent pas où elles vont, et qui y vont quand même.",
        "La reine est morte le lendemain, en poste ; pour une fois, la formule est juste.",
        "Dans la dernière cellule, une larve reçoit la gelée royale. Personne ne lui a rien expliqué ; elle sera reine, c’est déjà beaucoup."
      ],
      epilogue: [
        "Le printemps est revenu. Pas l’ancien : un neuf, un peu de travers, qui apprend.",
        "Les pulsatilles ont fleuri le long du cratère au dernier jour de neige, pile à l’heure, sans montre.",
        "Les ouvrières nées ce printemps ne sauront jamais rien de l’hiver qui ne finissait pas. C’est le privilège des générations suivantes : hériter des solutions sans les réunions.",
        "{clics} clics. On a compté, évidemment : c’est notre seul talent."
      ],
      variantes: {
        gardes: "Les mâles de la nouvelle reine iront au rassemblement cet été. Il y aura du monde là-haut, pour la première fois depuis longtemps.",
        expulses: "Il n’y aura pas de mâles au rassemblement cette année. L’an prochain, peut-être ; on revient toujours.",
        suivie: "Les éclaireuses ont déjà repéré trois prairies. Elles dansent pour chacune avec un enthousiasme que la direction trouve fatigant, et c’est bon signe.",
        ignoree: "La nouvelle ruche reste près du cratère, bien serrée. On a assez voyagé pour une vie, et même pour plusieurs."
      },
      heritage: { id: "graines-cratere", nom: "Graines du cratère", desc: "La pulsatille entre au catalogue dès le premier printemps, et l’hiver d’avant a eu ses mille heures.",
                  effets: [{ debloquer: ["pulsatille"] }, { fixer: { froid: 1000 } }] },
      accueil: {
        gardes: "Re-bonjour. Tu nous avais gardés, la dernière fois ; on s’en souvient, c’est notre seul talent.",
        expulses: "Re-bonjour. La dernière fois, tu nous as mis dehors en septembre ; pas de rancune, on revient toujours, c’est même à ça qu’on nous reconnaît."
      },
      carnet: { silhouette: "Une plume argentée au-dessus d’un trou plein de neige." } },

    { id: "couronne", nom: "La Couronne", quand: { tout: [{ drapeau: ["voie", "partir"] }, { drapeau: ["fleur", "cueillie"] }] },
      scenes: [
        "La reine a mangé la dernière pulsatille. Elle a repris des couleurs, de l’appétit, et l’habitude de donner des ordres.",
        "La colonie repart vers le nord, là où le froid recule un peu moins vite. Elle repartira l’an prochain, et le suivant : une ruche en tournée permanente, comme un cirque, sans les applaudissements."
      ],
      epilogue: [
        "Une reine en pleine santé, aucune fleur. La direction se porte bien, merci pour elle.",
        "Une graine argentée était restée prise dans la cire du vieux rayon, emportée sans qu’on le sache d’un campement à l’autre. Au printemps, une nettoyeuse l’a jetée dehors, au-dessus d’un talus.",
        "Trois ans plus tard, il y avait des pulsatilles sur ce talus. Personne ne l’a décidé ; c’est souvent comme ça que les bonnes choses arrivent.",
        "La vie trouve toujours un chemin, disait un film avec des dinosaures. Elle prend surtout celui qu’on n’avait pas prévu."
      ],
      variantes: {
        gardes: "Les mâles suivent la tournée et racontent, le soir, ce qu’ils ont vu au-dessus des villes vides. Personne ne les croit ; ils ont l’habitude.",
        expulses: "Sans les mâles, plus personne ne raconte. La colonie avance au jour le jour, sans nouvelles et sans regrets, ce qui revient presque au même.",
        suivie: "Les éclaireuses dansent chaque matin pour un nouveau nord. Le nord, lui, recule sans prévenir.",
        ignoree: "On voyage, mais on garde ses habitudes : même rayon, même place, même grappe. Une maison qui roule."
      },
      heritage: { id: "couronne", nom: "Couronne", desc: "La reine commence plus vigoureuse : ponte augmentée d’un cinquième.", effets: [{ mod: { cle: "mPonte", mul: 1.2 } }] },
      accueil: {
        gardes: "Re-bonjour. La dernière fois, tu as nourri la reine plutôt que la fleur ; elle te salue, elle a très bonne mine.",
        expulses: "Re-bonjour. Dehors, puis nomades : on a vu du pays grâce à toi, merci, on suppose."
      },
      carnet: { silhouette: "Une couronne posée sur une carte routière." } },

    { id: "arche", nom: "L’Arche", quand: { tout: [{ drapeau: ["voie", "rester"] }, { drapeau: ["fleur", "epargnee"] }] },
      scenes: [
        "La pulsatille passe en graines sur le rebord de la fenêtre. Les ventileuses soufflent dessus, et les plumes argentées partent dans le jardin que personne ne tond plus.",
        "La reine est morte au milieu de la Chambre froide, entourée ; pour une fois, « en poste » est le mot juste.",
        "Une larve reçoit la gelée. Elle naîtra dans une ruche qui sait fabriquer l’hiver, ce qui est une drôle de chose à savoir en naissant."
      ],
      epilogue: [
        "Le jardin s’est mis à l’heure de la ruche. Chaque année, la Chambre froide donne ses mille heures, et les pulsatilles fleurissent quand on le leur dit.",
        "Le bourdon, la souris et le sphinx sont restés. Personne ne paie de loyer : c’est une arche, pas une copropriété.",
        "Sur le carnet du toit, une dernière ligne est apparue, d’une écriture qui n’a rien d’humain : « Ruche 1 : bourdonne. RAS. »",
        "Pour la première fois, c’est vrai."
      ],
      variantes: {
        gardes: "Les mâles gardent la porte de la Chambre froide la nuit. Ils ne font rien, comme d’habitude, mais ils le font devant la bonne porte.",
        expulses: "Les mâles ne sont jamais revenus à l’intérieur. Au printemps, il y en a de nouveaux ; on ne leur dit pas tout de suite pour septembre.",
        suivie: "Les éclaireuses ont trouvé un vieux verger qui refleurit à l’heure de la ruche. Elles y vont en dansant, ce qui est mauvais pour la productivité et excellent pour le reste.",
        ignoree: "On n’a jamais quitté le jardin, et le jardin nous l’a bien rendu."
      },
      heritage: { id: "chambre-froide", nom: "Chambre froide", desc: "La Chambre froide peut se bâtir dès l’automne.", effets: [{ debloquer: ["chambre-froide"] }] },
      accueil: {
        gardes: "Re-bonjour. La Chambre froide est toujours là, si jamais ; on l’a gardée, comme tu nous avais gardés.",
        expulses: "Re-bonjour : on a fabriqué l’hiver ensemble, la dernière fois, même si tu nous avais d’abord mis dehors. On fait des choses étranges, en famille."
      },
      carnet: { silhouette: "Un pot sur une fenêtre, et du givre à l’intérieur." } },

    { id: "direction", nom: "La Direction", quand: { tout: [{ drapeau: ["voie", "rester"] }, { drapeau: ["fleur", "cueillie"] }] },
      scenes: [
        "La reine a mangé la pulsatille. La Chambre froide ne sert plus à rien, alors on y range des réserves : c’est ce que deviennent les bonnes idées, un placard.",
        "La ruche-forteresse tient avec le sirop trouvé dans la remise de l’apiculteur : des bocaux entiers, étiquetés de sa main, datés d’un été qui n’a pas eu de suite."
      ],
      epilogue: [
        "La direction a survécu, ce qui était l’objectif prioritaire de la direction.",
        "Mais des ouvrières avaient gardé quelques graines, prises dans une cellule froide au fond du rayon. Personne n’a voté, personne n’a fait de note de service ; elles vivent six semaines, elles n’ont pas le temps des complots.",
        "Elles l’ont fait quand même. Au printemps, elles ont sorti les graines et les ont lâchées dans le jardin, comme on jette des miettes.",
        "La direction n’a rien su. La prairie, si."
      ],
      variantes: {
        gardes: "Les mâles étaient au courant pour les graines. Ils n’ont rien dit, ce qui est leur talent principal, enfin utilisé à bon escient.",
        expulses: "Personne n’a prévenu les mâles ; ils l’ont su quand même, de dehors. On ne cache pas grand-chose à des gens qui n’ont rien d’autre à faire.",
        suivie: "Ce sont les éclaireuses qui ont choisi où lâcher les graines. Elles ont dansé pour l’endroit ; la direction a cru à une fête.",
        ignoree: "Les graines sont tombées à deux mètres de la ruche. On n’allait pas commencer à voyager maintenant."
      },
      heritage: { id: "remise", nom: "La remise", desc: "Les bocaux de l’apiculteur : 500 de miel au premier jour, avec un goût de rien.", effets: [{ ajouter: { miel: 500 } }] },
      accueil: {
        gardes: "Re-bonjour. La direction te fait savoir qu’elle est satisfaite ; nous, on te fait savoir que les ouvrières ont semé derrière son dos, garde-le pour toi.",
        expulses: "Re-bonjour. Tu nous as mis dehors, puis la direction a mangé la fleur ; les ouvrières ont réparé les deux sans s’en vanter, ce qui nous laisse toute la place."
      },
      carnet: { silhouette: "Un bocal de sirop étiqueté à la main." } }
  ],

  /* ───────── ACTE 3 : étapes ─────────
     Traversée : chaque étape s’achète (coût en miel) ; Siège : chaque étape s’atteint à un seuil d’heures de froid (clics « ventiler »). */
  etapes: {
    traversee: [
      { id: "t1-verger", nom: "Le Verger mort", cout: 120000, scene: "traversee-1", peindre: "ruines",
        textes: ["Le verger : des rangées de pommiers nus, bien alignés, comme des employés à qui on aurait oublié de dire que la boîte a fermé.",
                 "Pas une fleur. Une échelle contre un tronc, un panier renversé, et l’herbe qui a pris les allées."] },
      { id: "t2-ville", nom: "La Ville éteinte", cout: 200000, scene: "traversee-2", peindre: "ruines",
        textes: ["Vue d’en haut, la ville a laissé ses affaires en ordre : les routes, les piscines, les pelouses. Seulement, plus personne ne tond.",
                 "Une piscine verte, un parking où poussent des bouleaux, des climatiseurs immobiles sur les toits. Les humains sont partis sans laisser de mot ; c’était bien leur genre."] },
      { id: "t3-route", nom: "La Route", cout: 300000, scene: "traversee-3", peindre: "ruines", choix: "lentes",
        textes: ["L’autoroute file vers le nord, vide. Sur ses bords, quelqu’un avait semé des fleurs sauvages autrefois ; c’est désormais le seul restaurant ouvert sur trois cents kilomètres.",
                 "Les panneaux indiquent encore des villes, des distances, une aire de repos. On s’y repose, faute de mieux, sur le toit des voitures tièdes."] },
      { id: "t4-serres", nom: "Les Serres", cout: 450000, scene: "traversee-4", peindre: "ruines",
        textes: ["Des hectares de serres aux vitres crevées, où l’on faisait pousser des fraises en janvier. Dedans, il ne pousse plus que de la lumière.",
                 "Au bout des serres, la route monte. L’air fraîchit pour la première fois depuis un an, et la nuée accélère sans qu’on le lui demande."] },
      { id: "t5-cratere", nom: "Le Cratère", cout: 600000, scene: "traversee-5", peindre: "neige",
        textes: ["Une cuvette au creux des monts, où l’air froid descend chaque nuit et reste au fond, comme une flaque d’hiver oubliée.",
                 "Au milieu, une vieille station aux instruments rouillés et une petite serre aux vitres cassées. Quelqu’un notait ici les dates de floraison ; le dernier cahier est encore ouvert."] }
    ],
    siege: [
      { id: "s1-arche", nom: "L’Arche", froid: 200,
        textes: ["Un bourdon terrestre s’installe sous la ruche, dans un vieux nid de souris. Il ronronne toute la nuit ; c’est le seul voisin qui fait du bruit en dormant, et c’est rassurant."] },
      { id: "s2-mesange", nom: "La Mésange", froid: 400, choix: "mesange",
        textes: ["Les heures de froid montent, une à une, à la force des ailes. Dehors il fait quinze degrés ; dedans, une cellule se souvient de janvier."] },
      { id: "s3-sphinx", nom: "Le Sphinx", froid: 600,
        textes: ["Un sphinx tête-de-mort se glisse dans la Chambre froide, épuisé, et s’y pose sans rien voler. Même les voleurs cherchent le frais, cette année."] },
      { id: "s4-maison", nom: "La Maison vide", froid: 800,
        textes: ["La maison de l’apiculteur a les volets ouverts et personne derrière. Sur le rebord de la fenêtre, dans un pot fêlé, une rosette de feuilles duveteuses attend quelque chose.",
                 "Une étiquette est piquée dans la terre du pot, de son écriture : « Pulsatille. Pour celles du fond du jardin, si elles tiennent. »"] },
      { id: "s5-mille", nom: "Mille heures", froid: 1000,
        textes: ["Mille heures de froid. Dans le pot, la rosette pousse une tige, puis un bouton couvert de poils argentés."] }
    ]
  },

  /* ───────── COUCHE CACHÉE ───────── */
  cache: {
    bug: {
      7: "Ceci est absolument un bug. Ne cherche pas.",
      30: "Tu insistes, c’est touchant. Toujours un bug.",
      100: "Bon. Garde le chiffre en tête."
    },
    carnetTouches: 20,
    carnet: [
      { t: "Cerisier, première fleur :", voix: "carnet" },
      { t: "14 avril.", voix: "carnet" },
      { t: "11 avril.", voix: "carnet" },
      { t: "9 avril.", voix: "carnet" },
      { t: "2 avril.", voix: "carnet" },
      { t: "30 mars.", voix: "carnet" },
      { t: "21 mars.", voix: "carnet" },
      { t: "8 mars.", voix: "carnet" },
      { t: "3 février.", voix: "carnet" },
      { t: "RAS.", voix: "carnet" }
    ],
    reclamations: {
      10: "Ta réclamation a bien été enregistrée. Elle sera traitée dans l’ordre d’arrivée, après celles des ouvrières mortes.",
      50: "Le bureau des réclamations te remercie de ta patience. Il te rappelle que la patience est gratuite, contrairement au reste.",
      100: "Cent clics sur un bureau des réclamations : tu as l’étoffe d’une ouvrière. Ici, c’est un compliment."
    },
    /* angle : degrés, sens horaire, par rapport à l’azimut du soleil du jeu ; distance : km (≈ secondes de frétillement) */
    champs: [
      { id: "champ-sainfoin", angle: 40, distance: 1.2, fleur: "sainfoin",
        texte: "Un champ de sainfoin rose que personne ne fauche plus. Au-dessus, dans l’air chaud, des faux-bourdons tournent en rond sans raison apparente." },
      { id: "champ-melilot", angle: -70, distance: 2.5, fleur: "melilot",
        texte: "Du mélilot le long d’une voie ferrée morte. Un mâle y dort, vieux comme le Vieux ; il se réveille, te regarde, et dit seulement : « Déjà ? »" },
      { id: "champ-bleuet", angle: 110, distance: 0.6, fleur: "bleuet",
        texte: "Des bleuets dans un champ de blé que personne n’a moissonné. On raconte, au rassemblement, que les endroits se souviennent mieux que les bêtes." },
      { id: "champ-viperine", angle: -20, distance: 3.5, fleur: "viperine",
        texte: "De la vipérine sur un talus de cailloux, exactement là où une odeur de mâle t’attendait. Ça commence à faire beaucoup de coïncidences." },
      { id: "champ-lavoir", angle: 160, distance: 1.8, fleur: "tilleul-lavoir",
        texte: "Un vieux tilleul au bord d’un lavoir. Au-dessus du lavoir, un coin de ciel où il ne se passe rien, et où l’air vibre quand même." }
    ]
  }
};
