/* Laboratoire — catalogue des expériences. Global LB_EXPERIENCES (tableau).
   { id, titre, categorie:'serieux'|'fou'|'maison', niveau:1..3, danger:0..3, duree_min, resume,
     materiel:[type de récipient, appareil ou 'reactif:<id>'], etapes:[{texte, verifie?:{contient:[ids], regle:'<id>', T:{min}, ctx:{…}}}],
     observe, pourquoi, histoire, securite[], mineur_avec_adulte:bool, simulation_seule:bool,
     essai:{ items:{id:dose}, T?, ctx?, attendu:[ids de règles] }  (état minimal qui doit déclencher ces règles : sert aux tests),
     liste_courses?: pour « maison » seulement : de quoi faire chez soi (quantités domestiques) }
   Sécurité : les expériences de danger 3 sont « simulation_seule » : les étapes y restent des gestes (« verse un peu de… »), sans masse, sans concentration ni procédure reproductible. */
(function (g) {
  'use strict';
  var X = g.LB_EXPERIENCES = [];
  var SEC = {
    base: ['Porte des lunettes et des gants.', 'Aère la pièce.', 'Ne goûte jamais et ne sens pas directement un produit.'],
    flamme: ['Cheveux attachés, manches retroussées.', 'Éloigne les produits inflammables du bec.']
  };
  function e(o) {
    o.mineur_avec_adulte = o.mineur_avec_adulte != null ? o.mineur_avec_adulte : o.danger >= 1;
    o.simulation_seule = o.simulation_seule != null ? o.simulation_seule : o.danger >= 3;
    o.etapes = o.etapes.map(function (s) { return typeof s === 'string' ? { texte: s } : s; });
    X.push(o);
  }
  var cont = function () { return { contient: Array.prototype.slice.call(arguments) }; };

  /* ================= LABORATOIRE SÉRIEUX ================= */
  e({ id: 'indicateurs_ph', titre: 'Les couleurs du pH', categorie: 'serieux', niveau: 1, danger: 1, duree_min: 5,
    resume: 'Fais virer un indicateur du rouge au violet en passant d’un acide à une base.',
    materiel: ['portoir', 'tube-essai', 'pipette', 'reactif:universel', 'reactif:hcl', 'reactif:eau', 'reactif:bicarbonate', 'reactif:naoh'],
    etapes: ['Mets de l’eau dans trois tubes du portoir.', { texte: 'Ajoute à chacun quelques gouttes d’indicateur universel.', verifie: cont('eau', 'universel') }, 'Dans le premier tube, ajoute de l’acide dilué : il vire au rouge.', 'Dans le deuxième, ajoute une pointe de bicarbonate : il vire au bleu-vert.', 'Dans le troisième, ajoute de la soude : il vire au violet.'],
    observe: 'Une palette d’arc-en-ciel : rouge pour les acides, vert au neutre, bleu puis violet pour les bases.',
    pourquoi: 'L’indicateur est une molécule dont la couleur change quand elle gagne ou perd un ion hydrogène (une minuscule particule chargée, celle qui fait l’acidité). Plus il y en a (acide), plus c’est rouge.',
    histoire: 'Au XVIIe siècle, le chimiste Boyle remarquait déjà que le jus de violette devient rouge avec un acide et vert avec une base.',
    securite: SEC.base, essai: { items: { eau: 4, universel: .3, hcl: .6 }, attendu: [] } });
  e({ id: 'titrage', titre: 'Le titrage, goutte à goutte', categorie: 'serieux', niveau: 2, danger: 2, duree_min: 8,
    resume: 'Neutralise un acide avec une base, goutte à goutte, jusqu’à l’instant exact du virage.',
    materiel: ['burette', 'erlenmeyer', 'agitateur', 'reactif:hcl', 'reactif:naoh', 'reactif:phenol', 'reactif:eau'],
    etapes: [{ texte: 'Verse de l’acide dilué dans l’erlenmeyer, avec une goutte de phénolphtaléine (incolore).', verifie: cont('hcl', 'phenol') }, 'Remplis la burette de soude et pose l’erlenmeyer sur l’agitateur.', { texte: 'Ouvre le robinet goutte à goutte. Stoppe dès que la couleur rose reste.', verifie: { regle: 'hcl_naoh' } }],
    observe: 'Rien… rien… puis un éclair rose à chaque goutte qui disparaît en agitant, jusqu’au rose stable.',
    pourquoi: 'Tant qu’il reste de l’acide, la base est détruite à mesure. Dès que l’acide est épuisé, la goutte suivante rend le milieu basique : l’indicateur devient rose.',
    histoire: 'La burette a été inventée par le chimiste français Gay-Lussac vers 1824 pour doser les solutions.',
    securite: SEC.base, essai: { items: { hcl: .5, phenol: .1, eau: 3, naoh: .5 }, attendu: ['hcl_naoh'] } });
  e({ id: 'pluie_or', titre: 'La pluie d’or', categorie: 'serieux', niveau: 2, danger: 3, duree_min: 4,
    resume: 'Deux liquides incolores se mélangent et des paillettes dorées tombent lentement.',
    materiel: ['becher', 'erlenmeyer', 'reactif:pb_no3', 'reactif:ki', 'reactif:eau'],
    etapes: ['Dans un bécher, mets la solution de nitrate de plomb.', { texte: 'Verse doucement la solution d’iodure : un nuage jaune naît.', verifie: { regle: 'pluie_or' } }, 'Laisse reposer : les paillettes sédimentent comme une pluie d’or.'],
    observe: 'Un nuage jaune vif apparaît, puis des paillettes scintillantes tombent au fond.',
    pourquoi: 'Chaque liquide contient des ions (des atomes chargés électriquement, qui nagent librement). L’iodure de plomb se dissout très mal dans l’eau : dès que les deux ions se rencontrent, ils forment des cristaux solides jaunes.',
    histoire: 'Cette précipitation est un classique des laboratoires depuis le XIXe siècle. On la regarde en simulation : le plomb est toxique.',
    securite: ['Le plomb est toxique : cette expérience n’existe ici qu’en simulation.', 'Ne tente jamais de la reproduire.'], essai: { items: { pb_no3: 1, ki: 2, eau: 3 }, attendu: ['pluie_or'] } });
  e({ id: 'cuivre_ammoniac', titre: 'Du bleu au bleu profond', categorie: 'serieux', niveau: 2, danger: 2, duree_min: 6,
    resume: 'Une solution bleue de cuivre, un nuage bleu pâle, puis un bleu presque violet.',
    materiel: ['becher', 'pipette', 'reactif:cuso4', 'reactif:nh3', 'reactif:eau'],
    etapes: ['Prépare une solution de sulfate de cuivre dans un bécher d’eau : elle est bleu clair.', { texte: 'Ajoute quelques gouttes d’ammoniaque : un précipité bleu pâle se forme.', verifie: { regle: 'cuivre_ammoniac1' } }, { texte: 'Continue : le précipité se redissout en bleu profond.', verifie: { regle: 'cuivre_ammoniac2' } }],
    observe: 'Bleu clair, trouble bleuté, puis un bleu intense et limpide.',
    pourquoi: 'Au début, le cuivre s’associe à la base pour former un solide. En excès, l’ammoniaque s’accroche tout autour de chaque ion cuivre (on appelle cela un « complexe ») : cet assemblage absorbe la lumière autrement, d’où le bleu intense.',
    histoire: 'Ce bleu a servi de colorant : l’« eau céleste » des peintres du XVIIIe siècle.',
    securite: SEC.base.concat(['L’ammoniaque dégage une odeur piquante : travaille sous la hotte.']), essai: { items: { cuso4: .6, eau: 3, nh3: 2.5 }, attendu: ['cuivre_ammoniac1', 'cuivre_ammoniac2'] } });
  e({ id: 'cuivre_soude', titre: 'Le nuage bleu', categorie: 'serieux', niveau: 1, danger: 2, duree_min: 3,
    resume: 'La soude fait naître un nuage bleu gélatineux dans une solution de cuivre.',
    materiel: ['eprouvette', 'becher', 'reactif:cuso4', 'reactif:naoh', 'reactif:eau'],
    etapes: ['Mets de la solution de cuivre dans un bécher.', { texte: 'Verse doucement la soude le long de la paroi.', verifie: { regle: 'cuivre_soude' } }],
    observe: 'Un voile bleu clair se forme à la rencontre des liquides, puis tout le bécher se trouble.',
    pourquoi: 'Les ions cuivre et hydroxyde (des particules chargées présentes dans les deux liquides) forment un solide qui ne se dissout pas : c’est une précipitation, et le solide s’appelle un précipité.',
    histoire: 'Cette réaction sert à reconnaître le cuivre dans un échantillon inconnu.',
    securite: SEC.base, essai: { items: { cuso4: .5, eau: 3, naoh: 1.2 }, attendu: ['cuivre_soude'] } });
  e({ id: 'sang_pharaon', titre: 'Le sang du magicien', categorie: 'serieux', niveau: 1, danger: 2, duree_min: 3,
    resume: 'Du jaune pâle au rouge sang, d’un seul geste.',
    materiel: ['becher', 'pipette', 'reactif:fecl3', 'reactif:kscn', 'reactif:eau'],
    etapes: ['Dilue un peu de chlorure de fer dans de l’eau : jaune pâle.', { texte: 'Ajoute quelques gouttes de thiocyanate : rouge sang !', verifie: { regle: 'sang_pharaon' } }],
    observe: 'La couleur apparaît en volutes avant de s’étaler dans tout le bécher.',
    pourquoi: 'Les ions fer et thiocyanate s’associent en un assemblage très coloré (un « complexe »), même en minuscule quantité : la réaction sert à détecter le fer.',
    histoire: 'Les illusionnistes l’utilisaient pour des tours de « liquide qui devient du sang ».',
    securite: SEC.base, essai: { items: { fecl3: .3, kscn: .3, eau: 3 }, attendu: ['sang_pharaon'] } });
  e({ id: 'tests_flamme', titre: 'Les couleurs du feu', categorie: 'serieux', niveau: 2, danger: 2, duree_min: 6,
    resume: 'Chaque métal colore la flamme de sa propre couleur : la signature des feux d’artifice.',
    materiel: ['bunsen', 'spatule', 'verre-montre', 'reactif:sel', 'reactif:kcl', 'reactif:licl', 'reactif:cacl2', 'reactif:srcl2', 'reactif:cuso4'],
    etapes: ['Allume le bec Bunsen et règle l’air pour une flamme bleue.', { texte: 'Prends une pointe de sel sur la spatule et approche-la de la flamme.', verifie: { regle: 'flamme_sodium', ctx: { flamme: true } } }, 'Recommence avec les autres sels : lithium, calcium, strontium, cuivre, potassium.'],
    observe: 'Jaune pour le sodium, carmin pour le lithium, orange pour le calcium, rouge pour le strontium, vert-bleu pour le cuivre, lilas pour le potassium.',
    pourquoi: 'La chaleur donne de l’énergie aux atomes, qui la rendent ensuite sous forme de lumière de couleurs bien précises : chaque élément chimique a la sienne.',
    histoire: 'Bunsen et Kirchhoff ont inventé la spectroscopie avec ce bec en 1859, et ainsi découvert de nouveaux éléments.',
    securite: SEC.base.concat(SEC.flamme), essai: { items: { sel: .3 }, ctx: { flamme: true }, attendu: ['flamme_sodium'] } });
  e({ id: 'metaux_acide', titre: 'Le pop de l’hydrogène', categorie: 'serieux', niveau: 2, danger: 2, duree_min: 6,
    resume: 'Un métal dans l’acide fait des bulles ; ces bulles claquent à la flamme.',
    materiel: ['tube-essai', 'portoir', 'bunsen', 'reactif:zinc', 'reactif:hcl'],
    etapes: ['Mets quelques grenailles de zinc dans un tube.', { texte: 'Ajoute l’acide dilué : le tube bouillonne.', verifie: { regle: 'zinc_hcl' } }, { texte: 'Bouche le tube avec ton pouce, attends un peu, puis approche une flamme : pop !', verifie: { regle: 'hydrogene_pop', ctx: { flamme: true } } }],
    observe: 'Des bulles montent du métal, le tube chauffe, puis un « pop » sec à la flamme.',
    pourquoi: 'L’acide attaque le zinc en lui arrachant des électrons (les minuscules grains d’électricité des atomes), et le gaz formé est de l’hydrogène, qui explose doucement avec l’oxygène de l’air.',
    histoire: 'Henry Cavendish a isolé l’hydrogène en 1766 en plongeant des métaux dans l’acide.',
    securite: SEC.base.concat(SEC.flamme, ['Seulement de petits tubes : l’hydrogène est inflammable.']), essai: { items: { zinc: .5, hcl: 1.2 }, attendu: ['zinc_hcl'] } });
  e({ id: 'depot_cuivre', titre: 'Le clou qui se cuivre', categorie: 'serieux', niveau: 1, danger: 1, duree_min: 5,
    resume: 'Plonge du fer dans une solution bleue : il se couvre de cuivre rouge.',
    materiel: ['becher', 'reactif:cuso4', 'reactif:fer', 'reactif:eau'],
    etapes: ['Prépare une solution bleue de sulfate de cuivre.', { texte: 'Plonge de la paille de fer dedans.', verifie: { regle: 'fer_cuivre' } }, 'Attends : le fer se couvre d’un dépôt rouge pendant que le bleu pâlit.'],
    observe: 'Le métal se recouvre d’un manteau rouge cuivré ; la solution devient verdâtre.',
    pourquoi: 'Le fer cède ses électrons (les minuscules grains d’électricité des atomes) plus volontiers que le cuivre : il prend sa place dans la solution et le cuivre se dépose.',
    histoire: 'Au Moyen Âge, des alchimistes y voyaient une transmutation du fer en cuivre. Ce n’est qu’un échange.',
    securite: SEC.base, essai: { items: { cuso4: .6, fer: .4, eau: 3 }, attendu: ['fer_cuivre'] } });
  e({ id: 'co2_bougie', titre: 'Un gaz qui éteint le feu', categorie: 'serieux', niveau: 2, danger: 2, duree_min: 6,
    resume: 'Fabrique du gaz carbonique avec du marbre, et verse-le sur une flamme.',
    materiel: ['erlenmeyer', 'becher', 'bunsen', 'reactif:caco3', 'reactif:hcl'],
    etapes: ['Mets des morceaux de marbre dans l’erlenmeyer.', { texte: 'Ajoute l’acide : ça mousse.', verifie: { regle: 'hcl_marbre' } }, { texte: 'Penche l’erlenmeyer au-dessus d’une bougie allumée, sans verser de liquide.', verifie: { regle: 'co2_eteint', ctx: { bougie: true } } }],
    observe: 'La flamme vacille et s’éteint, comme si on y avait versé un liquide invisible.',
    pourquoi: 'Le gaz carbonique est plus lourd que l’air : il coule dans le récipient et prive la flamme d’oxygène.',
    histoire: 'Le chimiste Black l’a isolé en 1754 ; il l’appelait l’« air fixe ».',
    securite: SEC.base.concat(SEC.flamme), essai: { items: { caco3: 1, hcl: 1.5 }, attendu: ['hcl_marbre'] } });
  e({ id: 'electrolyse_eau', titre: 'Couper l’eau en deux', categorie: 'serieux', niveau: 2, danger: 1, duree_min: 5,
    resume: 'Un courant électrique sépare l’eau en hydrogène et en oxygène.',
    materiel: ['becher', 'eprouvette', 'reactif:eau', 'reactif:na2so4'],
    etapes: ['Remplis un cristallisoir d’eau avec une pincée de sulfate de sodium.', 'Plonge les deux électrodes et allume le courant.', { texte: 'Regarde les bulles : deux fois plus d’un côté que de l’autre.', verifie: { regle: 'electrolyse', ctx: { courant: true } } }],
    observe: 'Des bulles se forment sur les deux électrodes ; le tube d’hydrogène se remplit deux fois plus vite.',
    pourquoi: 'L’eau, H₂O, contient deux hydrogènes pour un oxygène. Le courant rompt les liaisons.',
    histoire: 'Nicholson et Carlisle l’ont réalisée en 1800, quelques semaines après l’invention de la pile.',
    securite: SEC.base, essai: { items: { eau: 4, na2so4: .3 }, ctx: { courant: true }, attendu: ['electrolyse'] } });
  e({ id: 'horloge_iode', titre: 'L’horloge qui bascule', categorie: 'serieux', niveau: 3, danger: 2, duree_min: 5,
    resume: 'Rien ne se passe… puis, d’un coup, tout devient noir-bleu.',
    materiel: ['becher', 'agitateur', 'reactif:h2o2_3', 'reactif:ki', 'reactif:hcl', 'reactif:amidon', 'reactif:eau'],
    etapes: ['Dans un bécher sur l’agitateur : eau, un peu d’acide, empois d’amidon et iodure.', { texte: 'Ajoute l’eau oxygénée et lance le chrono.', verifie: { regle: 'horloge_iode' } }],
    observe: 'Pendant quelques secondes, le liquide reste clair. Soudain il vire au bleu-noir.',
    pourquoi: 'L’iode formé est tout de suite détruit par un autre ingrédient. Quand celui-ci est épuisé, l’iode s’accumule et se colle à l’amidon : couleur !',
    histoire: 'Ces « réactions-horloges » ont été décrites par Landolt en 1886.',
    securite: SEC.base, essai: { items: { h2o2_3: .5, ki: .2, hcl: .2, amidon: .3, eau: 3 }, attendu: ['horloge_iode'] } });
  e({ id: 'bleu_bouteille', titre: 'La bouteille bleue', categorie: 'serieux', niveau: 2, danger: 1, duree_min: 5,
    resume: 'Secoue : la bouteille devient bleue. Laisse reposer : elle se décolore.',
    materiel: ['erlenmeyer', 'reactif:bleu_methylene', 'reactif:glucose', 'reactif:naoh', 'reactif:eau'],
    etapes: ['Dissous le glucose et la soude dans l’eau, ajoute le bleu de méthylène.', { texte: 'Pose le bouchon, laisse reposer : le bleu s’efface.', verifie: { regle: 'bleu_bouteille_rouge' } }, { texte: 'Secoue : le bleu revient.', verifie: { regle: 'bleu_bouteille_ox', ctx: { secoue: true } } }],
    observe: 'Bleu → incolore au repos, bleu → incolore, autant de fois que tu veux.',
    pourquoi: 'Au repos le glucose prive le colorant d’oxygène. Secouer fait entrer l’oxygène de l’air dans le liquide et le colorant redevient bleu.',
    histoire: 'Le bleu de méthylène sert aussi de médicament et de colorant pour le microscope.',
    securite: SEC.base, essai: { items: { bleu_methylene: .1, glucose: .5, naoh: .3, eau: 4 }, ctx: { secoue: false }, attendu: ['bleu_bouteille_rouge'] } });
  e({ id: 'luminol', titre: 'Une lumière sans chaleur', categorie: 'serieux', niveau: 2, danger: 1, duree_min: 4,
    resume: 'Dans le noir, une lueur bleue naît dans un bécher.',
    materiel: ['becher', 'reactif:luminol', 'reactif:h2o2_3', 'reactif:k3fe'],
    etapes: ['Éteins la lumière de la pièce.', { texte: 'Mélange le luminol, l’eau oxygénée et le catalyseur.', verifie: { regle: 'luminol' } }],
    observe: 'Un liquide qui brille doucement en bleu pendant près d’une demi-minute.',
    pourquoi: 'Le luminol réagit avec l’oxygène et libère son énergie directement sous forme de lumière, sans passer par la chaleur : c’est la chimiluminescence (de la lumière produite par une réaction chimique).',
    histoire: 'Les enquêteurs l’emploient pour révéler d’infimes traces de sang, car le fer du sang sert de catalyseur (il accélère la réaction).',
    securite: SEC.base, essai: { items: { luminol: .4, h2o2_3: .4, k3fe: .1 }, attendu: ['luminol'] } });
  e({ id: 'fluorescence', titre: 'Sous la lumière noire', categorie: 'serieux', niveau: 1, danger: 0, duree_min: 3,
    resume: 'Un liquide jaune-vert devient éblouissant sous la lampe ultraviolette.',
    materiel: ['becher', 'reactif:fluoresceine', 'reactif:eau'],
    etapes: ['Dilue la fluorescéine dans l’eau.', { texte: 'Allume la lampe ultraviolette dans le noir.', verifie: { regle: 'fluo_uv', ctx: { uv: true } } }],
    observe: 'Le liquide brille en vert vif, comme s’il était éclairé de l’intérieur.',
    pourquoi: 'La molécule absorbe la lumière ultraviolette, invisible, et la réémet aussitôt en vert, visible : la fluorescence.',
    histoire: 'On s’en sert pour suivre le trajet d’eaux souterraines : quelques gouttes colorent une rivière entière.',
    securite: ['Ne regarde pas directement la lampe ultraviolette.'], mineur_avec_adulte: false, essai: { items: { fluoresceine: .2, eau: 4 }, ctx: { uv: true }, attendu: ['fluo_uv'] } });
  e({ id: 'glace_chaude', titre: 'La glace chaude', categorie: 'serieux', niveau: 1, danger: 0, duree_min: 3,
    resume: 'Un liquide limpide fige d’un coup en cristaux en chauffant.',
    materiel: ['erlenmeyer', 'cristallisoir', 'reactif:acetate_sursat'],
    etapes: ['Verse doucement la solution sursaturée dans le cristallisoir, sans la secouer.', { texte: 'Touche-la du doigt, ou frappe le bord : elle cristallise.', verifie: { regle: 'acetate_cristal', ctx: { choc: true } } }],
    observe: 'Un front de cristaux blancs s’étend à toute vitesse, comme de la glace, et la masse devient tiède.',
    pourquoi: 'La solution contient plus de sel que ce qu’elle peut normalement dissoudre : elle est dans un équilibre fragile. Un germe suffit à déclencher la cristallisation (la formation des cristaux), qui libère de la chaleur.',
    histoire: 'On l’utilise dans les chaufferettes réutilisables : il suffit de les replonger dans l’eau bouillante.',
    securite: ['Le liquide peut être tiède à chaud : ne le touche qu’une fois cristallisé.'], mineur_avec_adulte: false, essai: { items: { acetate_sursat: 2 }, ctx: { choc: true }, attendu: ['acetate_cristal'] } });
  e({ id: 'acide_dans_eau', titre: 'La règle d’or', categorie: 'serieux', niveau: 2, danger: 3, duree_min: 4,
    resume: 'Pourquoi verse-t-on toujours l’acide dans l’eau, jamais l’inverse ? Compare les deux ordres.',
    materiel: ['becher', 'reactif:h2so4', 'reactif:eau'],
    etapes: ['Essaie d’abord le bon ordre : de l’eau dans le bécher, puis l’acide concentré en filet.', { texte: 'Regarde : le mélange chauffe mais reste sage.', verifie: { regle: 'acide_eau', ctx: { ordre: 'acide_dans_eau' } } }, { texte: 'Puis le mauvais ordre : l’eau sur l’acide.', verifie: { regle: 'eau_dans_acide', ctx: { ordre: 'eau_dans_acide' } } }],
    observe: 'Dans le bon ordre, un nuage de chaleur ; dans le mauvais, une éruption de gouttelettes acides.',
    pourquoi: 'L’acide concentré dégage énormément de chaleur en se diluant. Une goutte d’eau sur l’acide bout instantanément et projette l’acide autour.',
    histoire: 'Les chimistes retiennent la règle par une comptine : « Fais ce que dois, acide dans l’eau. »',
    securite: ['Simulation uniquement : l’acide concentré brûle gravement.'], essai: { items: { h2so4: .5, eau: 1 }, ctx: { ordre: 'eau_dans_acide' }, attendu: ['eau_dans_acide'] } });
  e({ id: 'reaction_oscillante', titre: 'Le cœur chimique', categorie: 'serieux', niveau: 3, danger: 3, duree_min: 6,
    resume: 'Une solution qui bat : rouge, bleu, rouge, bleu, toute seule.',
    materiel: ['becher', 'agitateur', 'reactif:bromate', 'reactif:malonique', 'reactif:ferroine'],
    etapes: ['Mélange les trois solutions sur l’agitateur.', { texte: 'Laisse l’agitateur tourner et observe.', verifie: { regle: 'bz', ctx: { agite: true } } }],
    observe: 'La couleur oscille de façon régulière pendant plusieurs minutes, avec des vagues colorées si on laisse reposer.',
    pourquoi: 'Plusieurs réactions se relancent et se freinent mutuellement : comme un thermostat chimique. Le système ne s’arrête pas tout de suite.',
    histoire: 'Belousov l’a découverte en 1950 ; sa revue a refusé de la publier, car cela semblait contredire les lois de la physique sur la chaleur et l’énergie (la thermodynamique). Elle est devenue célèbre ensuite.',
    securite: ['Simulation uniquement : le bromate est toxique.'], essai: { items: { bromate: .3, malonique: .3, ferroine: .1 }, ctx: { agite: true }, attendu: ['bz'] } });

  /* ================= LABORATOIRE DU SAVANT FOU ================= */
  var fou = function (o) { o.categorie = 'fou'; o.danger = o.danger == null ? 3 : o.danger; e(o); };
  fou({ id: 'sodium_torpille', titre: 'La torpille de métal', niveau: 2, duree_min: 3, resume: 'Un métal mou file sur l’eau en sifflant et finit en flamme jaune.',
    materiel: ['cristallisoir', 'pince', 'reactif:sodium', 'reactif:eau'], etapes: ['Remplis le cristallisoir d’eau.', { texte: 'Dépose un petit morceau de sodium.', verifie: { regle: 'sodium_eau' } }],
    observe: 'Le morceau file en tous sens, siffle, s’enflamme en jaune puis claque.', pourquoi: 'Le sodium cède très facilement un électron à l’eau, ce qui dégage de l’hydrogène et beaucoup de chaleur : le gaz s’enflamme.',
    histoire: 'Humphry Davy l’a isolé en 1807 par électrolyse de soude fondue et a fait des découvertes spectaculaires en quelques jours.', securite: ['Simulation uniquement : cette réaction projette de la soude caustique.'], essai: { items: { sodium: .3, eau: 4 }, attendu: ['sodium_eau'] } });
  fou({ id: 'serpent_carbone', titre: 'Le serpent noir', niveau: 2, duree_min: 4, resume: 'Du sucre blanc devient une colonne de charbon qui gonfle.',
    materiel: ['becher', 'reactif:sucre', 'reactif:h2so4'], etapes: ['Remplis un bécher de sucre en poudre.', { texte: 'Verse un peu d’acide concentré et recule.', verifie: { regle: 'acide_sucre' } }],
    observe: 'Le sucre jaunit, brunit, noircit, et une colonne de mousse noire s’élève en fumant, avec une odeur de caramel brûlé.', pourquoi: 'L’acide absorbe l’eau contenue dans le sucre. Il reste du carbone pur, que la vapeur d’eau gonfle en colonne.',
    histoire: 'On l’appelle aussi le « serpent de Pharaon » dans les salles de classe.', securite: ['Simulation uniquement : l’acide concentré provoque de graves brûlures.'], essai: { items: { sucre: 2, h2so4: .8 }, attendu: ['acide_sucre'] } });
  fou({ id: 'volcan_cendres', titre: 'Le volcan de verre', niveau: 2, duree_min: 3, resume: 'Un tas orange prend feu et se transforme en volcan de cendres vertes.',
    materiel: ['capsule', 'bunsen-fou', 'reactif:dichromate'], etapes: ['Dispose le tas orange en cône sur la capsule.', { texte: 'Approche une flamme du sommet.', verifie: { regle: 'volcan_dichromate', ctx: { flamme: true } } }],
    observe: 'Un point rougeoie, des étincelles jaillissent, une cendre verte gonfle.', pourquoi: 'La poudre contient à la fois de quoi brûler et de quoi fournir l’oxygène : une fois lancée, la réaction s’entretient seule en dégageant de l’azote.',
    histoire: 'C’est une démonstration historique, aujourd’hui abandonnée en classe, car le produit peut provoquer des cancers.', securite: ['Simulation uniquement : le produit de départ est cancérogène.'], essai: { items: { dichromate: 1 }, ctx: { flamme: true }, attendu: ['volcan_dichromate'] } });
  fou({ id: 'ours_hurleur', titre: 'L’ourson qui hurle', niveau: 2, duree_min: 3, resume: 'Un bonbon gélifié tombe dans un tube chauffé et s’y embrase en sifflant.',
    materiel: ['tube-essai', 'bunsen-fou', 'reactif:chlorate', 'reactif:ours'], etapes: ['Chauffe le tube jusqu’à ce que la poudre fonde.', { texte: 'Laisse tomber le bonbon dedans.', verifie: { regle: 'ours_chlorate', T: { min: 150 } } }],
    observe: 'Un sifflement, une flamme violette, une épaisse fumée blanche.', pourquoi: 'Le sucre brûle en un éclair car la poudre fondue lui fournit tout l’oxygène nécessaire.',
    histoire: 'Cette démonstration porte un nom en anglais : « le bonbon qui hurle ».', securite: ['Simulation uniquement : cette expérience a causé de graves accidents.'], essai: { items: { chlorate: .5, ours: .5 }, T: 200, attendu: ['ours_chlorate'] } });
  fou({ id: 'thermite', titre: 'Le fer qui coule', niveau: 3, duree_min: 4, resume: 'Une poudre grise s’embrase et fait couler du fer incandescent.',
    materiel: ['capsule', 'bunsen-fou', 'reactif:thermite', 'reactif:ruban_mg'], etapes: ['Remplis le creuset de poudre et pose un ruban de magnésium comme mèche.', { texte: 'Allume la mèche et recule.', verifie: { regle: 'thermite_allumage', ctx: { flamme: true } } }],
    observe: 'Une lumière aveuglante, une pluie d’étincelles, du métal liquide incandescent qui coule au fond.', pourquoi: 'L’aluminium aime tellement l’oxygène qu’il l’arrache à l’oxyde de fer (de la rouille). C’est si énergique que le fer fond.',
    histoire: 'Hans Goldschmidt l’a inventée en 1893 ; elle sert encore à souder des rails.', securite: ['Simulation uniquement : cette réaction atteint des températures mortelles.'], essai: { items: { thermite: 1, ruban_mg: .2 }, ctx: { flamme: true }, attendu: ['thermite_allumage'] } });
  fou({ id: 'flamme_spontanee', titre: 'Le feu sans allumette', niveau: 2, duree_min: 3, resume: 'On verse un liquide sur de la poudre violette : au bout de quelques secondes, ça s’enflamme tout seul.',
    materiel: ['capsule', 'reactif:kmno4', 'reactif:glycerol'], etapes: ['Fais un petit tas de poudre violette.', { texte: 'Creuse-le et verse un peu de glycérol, puis attends.', verifie: { regle: 'permanganate_glycerol' } }],
    observe: 'Rien, puis de la fumée, puis une flamme violette qui jaillit de la poudre.', pourquoi: 'La réaction chauffe lentement, jusqu’à une température où elle s’emballe : elle s’allume seule.',
    histoire: 'Les explorateurs l’ont parfois employée pour faire du feu en pleine nature.', securite: ['Simulation uniquement : la flamme apparaît soudainement.'], essai: { items: { kmno4: .6, glycerol: .5 }, attendu: ['permanganate_glycerol'] } });
  fou({ id: 'dentifrice_geant', titre: 'Le dentifrice de l’éléphant géant', niveau: 2, duree_min: 3, resume: 'Une mousse fumante jaillit d’une éprouvette, comme un serpent de pâte dentifrice.',
    materiel: ['eprouvette-torsadee', 'reactif:h2o2_30', 'reactif:liquide_vaisselle', 'reactif:colorant_bleu', 'reactif:ki'], etapes: ['Mélange le liquide vaisselle et un colorant à l’eau oxygénée concentrée.', { texte: 'Ajoute l’iodure et recule.', verifie: { regle: 'elephant_ki' } }],
    observe: 'Une colonne de mousse chaude et fumante explose vers le haut.', pourquoi: 'L’iodure joue le rôle de catalyseur : il accélère énormément la décomposition de l’eau oxygénée, sans être consommé. L’oxygène libéré est piégé dans le savon et ça mousse.',
    histoire: 'Cette version de laboratoire du « dentifrice d’éléphant » dégage de la chaleur : la mousse fume.', securite: ['Simulation uniquement : l’eau oxygénée concentrée brûle la peau.'], essai: { items: { h2o2_30: 1, liquide_vaisselle: .3, ki: .2 }, attendu: ['elephant_ki'] } });
  fou({ id: 'fantome_blanc', titre: 'Le fantôme blanc', niveau: 1, duree_min: 3, resume: 'Deux flacons ouverts face à face : un voile blanc apparaît entre eux.',
    materiel: ['flacon-carre-fou', 'flacon-bulbeux', 'reactif:hcl_conc', 'reactif:nh3'], etapes: ['Dispose les flacons à quelques centimètres l’un de l’autre, bouchons ôtés.', { texte: 'Attends que les vapeurs se rencontrent.', verifie: { regle: 'fantome_blanc' } }],
    observe: 'Un voile blanc s’épaissit en une nappe entre les deux flacons.', pourquoi: 'Les deux vapeurs réagissent dans l’air et forment un sel solide en grains minuscules : de la fumée.',
    histoire: 'On distingue ainsi l’ammoniac de l’acide chlorhydrique à distance, à l’odeur et à la fumée.', securite: ['Simulation uniquement : les vapeurs sont irritantes.'], essai: { items: { hcl_conc: .5, nh3: .5 }, attendu: ['fantome_blanc'] } });
  fou({ id: 'arbre_argent', titre: 'L’arbre de Diane', niveau: 2, duree_min: 4, resume: 'Un fil de cuivre se couvre d’aiguilles d’argent qui poussent comme un arbre de givre.',
    materiel: ['fiole-serpentin', 'reactif:agno3', 'reactif:cuivre', 'reactif:eau'], etapes: ['Mets un fil de cuivre dans la solution d’argent.', { texte: 'Laisse reposer : l’arbre pousse.', verifie: { regle: 'arbre_diane' } }],
    observe: 'Des aiguilles brillantes poussent en éventail sur le fil, tandis que le liquide vire au bleu.', pourquoi: 'Le cuivre prend la place de l’argent dans la solution ; l’argent se dépose en cristaux ramifiés.',
    histoire: 'Les alchimistes y voyaient la naissance d’un « arbre philosophique ».', securite: ['Simulation uniquement : le nitrate d’argent tache la peau et brûle.'], danger: 2, simulation_seule: true, essai: { items: { agno3: .5, cuivre: .3, eau: 3 }, attendu: ['arbre_diane'] } });
  fou({ id: 'gaz_brun', titre: 'La brume rousse', niveau: 2, duree_min: 3, resume: 'Un fil de cuivre se dissout dans l’acide en dégageant un gaz roux.',
    materiel: ['ballon-tordu', 'reactif:hno3', 'reactif:cuivre'], etapes: ['Pose un fil de cuivre dans le ballon.', { texte: 'Verse l’acide concentré et observe de loin.', verifie: { regle: 'cuivre_nitrique' } }],
    observe: 'Le fil fond, le liquide devient bleu-vert, une brume rousse remplit le ballon.', pourquoi: 'L’acide arrache des électrons au cuivre et se transforme en gaz brun.',
    histoire: 'Ce gaz brun est célèbre : les premiers chimistes l’appelaient « vapeurs rutilantes ».', securite: ['Simulation uniquement : ce gaz est très dangereux.'], essai: { items: { hno3: .8, cuivre: .3 }, attendu: ['cuivre_nitrique'] } });
  fou({ id: 'eclair_magnesium', titre: 'Le flash du magnésium', niveau: 1, duree_min: 3, danger: 2, resume: 'Un ruban de métal brûle avec une lumière blanche éblouissante.',
    materiel: ['bunsen-fou', 'reactif:ruban_mg'], etapes: ['Tiens le ruban avec la pince, loin du visage.', { texte: 'Approche-le de la flamme.', verifie: { regle: 'mg_flash', ctx: { flamme: true } } }],
    observe: 'Une lumière blanche aveuglante et une cendre blanche.', pourquoi: 'Le magnésium se combine à l’oxygène en dégageant beaucoup de lumière et de chaleur.',
    histoire: 'Les photographes du XIXe siècle s’en servaient comme flash.', securite: ['Ne regarde jamais la flamme directement.'], simulation_seule: true, essai: { items: { ruban_mg: .3 }, ctx: { flamme: true }, attendu: ['mg_flash'] } });
  fou({ id: 'bulle_hydrogene', titre: 'La bulle qui claque', niveau: 2, duree_min: 3, danger: 2, resume: 'Des bulles de savon remplies d’hydrogène explosent à la flamme.',
    materiel: ['eprouvette-torsadee', 'bunsen-fou', 'reactif:zinc', 'reactif:hcl', 'reactif:liquide_vaisselle'], etapes: ['Fabrique de l’hydrogène avec du zinc et de l’acide, et dirige le gaz vers l’eau savonneuse.', { texte: 'Approche une flamme de la mousse.', verifie: { regle: 'hydrogene_pop', ctx: { flamme: true } } }],
    observe: 'Un « boum » et un éclair orange sans fumée.', pourquoi: 'L’hydrogène brûle avec l’oxygène de l’air : le produit est de l’eau.',
    histoire: 'Le gaz a servi à gonfler les dirigeables, jusqu’à l’accident du Hindenburg.', securite: ['Simulation uniquement : l’hydrogène forme avec l’air un mélange explosif.'], simulation_seule: true, essai: { items: { zinc: .5, hcl: 1.2, liquide_vaisselle: .2 }, attendu: ['zinc_hcl'] } });
  fou({ id: 'bobine_tesla', titre: 'Les éclairs de la bobine', niveau: 1, duree_min: 2, danger: 1, resume: 'La bobine de Tesla fait jaillir des éclairs et allume un tube sans fil.',
    materiel: ['bobine-tesla', 'tube-essai'], etapes: [{ texte: 'Enclenche l’interrupteur de la bobine.', verifie: { effet: 'eclair' } }, 'Approche un tube fluorescent : il s’allume sans fil.'],
    observe: 'Des arcs violets crépitent dans l’air et le tube s’éclaire à distance.', pourquoi: 'Un champ électrique très rapide et très intense ionise l’air (il le rend conducteur) et excite le gaz du tube, qui émet de la lumière.',
    histoire: 'Nikola Tesla rêvait de transmettre de l’énergie sans fil à travers le monde.', securite: ['Ne touche jamais une vraie bobine en marche.'], simulation_seule: true, essai: { items: {}, attendu: [] } });

  /* ================= À LA MAISON ================= */
  var maison = function (o) { o.categorie = 'maison'; o.danger = o.danger || 0; o.simulation_seule = false; e(o); };
  var ADULTE_CHAUD = 'Si tu es mineur, fais-le avec un adulte : eau chaude.';
  maison({ id: 'volcan_maison', titre: 'Le volcan de cuisine', niveau: 1, duree_min: 5, danger: 0, resume: 'Du vinaigre sur du bicarbonate : une éruption de mousse colorée.',
    materiel: ['bouteille', 'bol', 'reactif:vinaigre', 'reactif:bicarbonate', 'reactif:liquide_vaisselle', 'reactif:colorant_rouge'],
    liste_courses: ['1 petite bouteille ou un verre', '2 cuillères à soupe de bicarbonate', '1 verre de vinaigre blanc', '1 cuillère à café de liquide vaisselle', 'un peu de colorant alimentaire', 'un grand plateau ou un bol pour recueillir'],
    etapes: ['Mets le bicarbonate, le liquide vaisselle et le colorant au fond de la bouteille, posée dans un bol.', { texte: 'Verse le vinaigre d’un coup et recule.', verifie: { regle: 'vinaigre_bicarbonate' } }],
    observe: 'Un flot de mousse colorée déborde en pétillant.', pourquoi: 'Le vinaigre (un acide) attaque le bicarbonate et libère du gaz carbonique. Le liquide vaisselle emprisonne le gaz dans des bulles : ça mousse.',
    histoire: 'Cette expérience figure dans les manuels de sciences depuis plus d’un siècle.', securite: ['Ne ferme jamais le récipient : le gaz doit pouvoir sortir.', 'Ne mets pas les mains dans les yeux ensuite.'], mineur_avec_adulte: false,
    essai: { items: { vinaigre: 1.5, bicarbonate: 1, liquide_vaisselle: .2, colorant_rouge: .05 }, attendu: ['vinaigre_bicarbonate'] } });
  maison({ id: 'chou_rouge', titre: 'L’arc-en-ciel de chou rouge', niveau: 1, duree_min: 15, resume: 'Fabrique un indicateur coloré avec un chou et teste vinaigre, citron, bicarbonate…',
    materiel: ['verre', 'verre', 'verre', 'cuillere', 'reactif:chou_rouge', 'reactif:vinaigre', 'reactif:citron', 'reactif:bicarbonate', 'reactif:eau'],
    liste_courses: ['quelques feuilles de chou rouge', 'de l’eau chaude (adulte)', '3 verres transparents', 'vinaigre, jus de citron, bicarbonate, eau du robinet'],
    etapes: ['Fais tremper des feuilles hachées dans de l’eau chaude : le jus devient violet.', { texte: 'Verse un peu de jus dans trois verres et ajoute dans l’un du vinaigre.', verifie: cont('chou_rouge', 'vinaigre') }, 'Dans le deuxième, du citron. Dans le troisième, du bicarbonate.'],
    observe: 'Rose vif avec le vinaigre, rose pâle avec le citron, bleu-vert avec le bicarbonate.', pourquoi: 'Le chou rouge contient des anthocyanes, des pigments (des substances colorées) dont la couleur dépend de l’acidité.',
    histoire: 'Le même pigment colore les myrtilles et les violettes.', securite: [ADULTE_CHAUD, 'Ne bois pas les mélanges.'], mineur_avec_adulte: true,
    essai: { items: { chou_rouge: .5, vinaigre: .5, eau: 1 }, attendu: ['chou_rouge_info'] } });
  maison({ id: 'dentifrice_elephant', titre: 'Le dentifrice de l’éléphant', niveau: 1, duree_min: 6, danger: 1, resume: 'Une mousse géante jaillit d’une bouteille : la levure fait un tour de magie.',
    materiel: ['bouteille', 'bol', 'cuillere', 'reactif:h2o2_3', 'reactif:levure', 'reactif:liquide_vaisselle', 'reactif:colorant_bleu', 'reactif:eau_chaude'],
    liste_courses: ['1 petite bouteille en plastique', '1/2 verre d’eau oxygénée à 3 % (pharmacie)', '1 cuillère à soupe de levure sèche', '3 cuillères à soupe d’eau tiède', '1 cuillère à soupe de liquide vaisselle', 'colorant alimentaire', 'un grand bac'],
    etapes: ['Verse l’eau oxygénée, le liquide vaisselle et le colorant dans la bouteille.', 'Dans un bol, dilue la levure dans l’eau tiède.', { texte: 'Verse la levure dans la bouteille.', verifie: { regle: 'elephant' } }],
    observe: 'Une mousse colorée, tiède, sort de la bouteille comme du dentifrice.', pourquoi: 'La levure contient une enzyme (une molécule qui accélère une réaction) qui casse l’eau oxygénée en eau et en oxygène. Le gaz est piégé par le savon.',
    histoire: 'Ce « tour de magie » a été popularisé par Hugh Hunt ; la mousse est inoffensive.', securite: ['Lunettes de protection : l’eau oxygénée picote les yeux.', 'Fais-le avec un adulte si tu es mineur.', 'Ne bois pas le liquide.', 'N’emploie jamais d’eau oxygénée plus concentrée que celle de la pharmacie.'], mineur_avec_adulte: true,
    essai: { items: { h2o2_3: 1.5, levure: .3, liquide_vaisselle: .2, colorant_bleu: .05, eau_chaude: .3 }, attendu: ['elephant'] } });
  maison({ id: 'tour_densite', titre: 'La tour de densité', niveau: 1, duree_min: 8, resume: 'Empile du miel, du liquide vaisselle, de l’eau colorée et de l’huile dans un seul verre.',
    materiel: ['verre', 'cuillere', 'reactif:miel', 'reactif:liquide_vaisselle', 'reactif:eau', 'reactif:colorant_bleu', 'reactif:huile'],
    liste_courses: ['1 verre haut', 'miel, liquide vaisselle, eau colorée, huile de tournesol', '1 cuillère'],
    etapes: ['Verse le miel au fond sans toucher les parois.', 'Verse doucement le liquide vaisselle, puis l’eau colorée, puis l’huile, en les faisant couler sur le dos d’une cuillère.', { texte: 'Regarde les couches.', verifie: cont('miel', 'huile') }],
    observe: 'Quatre couches bien nettes, du plus lourd en bas au plus léger en haut.', pourquoi: 'Plus un liquide est dense (plus de matière dans le même volume), plus il descend. L’huile ne se mélange pas à l’eau : elle reste dessus.',
    histoire: 'Archimède aurait compris la densité de la couronne du roi en prenant son bain.', securite: ['Ne bois pas les mélanges.'], mineur_avec_adulte: false, essai: { items: { miel: 1, liquide_vaisselle: 1, eau: 1, colorant_bleu: .05, huile: 1 }, attendu: [] } });
  maison({ id: 'encre_citron', titre: 'L’encre invisible', niveau: 1, duree_min: 10, resume: 'Écris avec du jus de citron : le message apparaît avec la chaleur.',
    materiel: ['verre', 'cuillere', 'reactif:jus_citron_papier'],
    liste_courses: ['1 citron', 'un coton-tige ou un pinceau', 'du papier blanc', 'un sèche-cheveux (ou un radiateur tiède)'],
    etapes: ['Écris un message avec un coton-tige trempé dans le jus de citron.', 'Laisse sécher : il disparaît.', { texte: 'Chauffe doucement le papier avec un sèche-cheveux (jamais de flamme).', verifie: { regle: 'encre_citron', ctx: { sec: true } } }],
    observe: 'Des lettres brunes apparaissent peu à peu sur le papier.', pourquoi: 'Le jus de citron contient de l’acide et du sucre qui brunissent plus tôt que le papier quand on chauffe.',
    histoire: 'Les espions s’en servaient déjà à l’époque des Romains.', securite: ['Pas de flamme : seulement un sèche-cheveux ou un radiateur.', 'Si tu es mineur, fais-le avec un adulte pour le sèche-cheveux.'], mineur_avec_adulte: true,
    essai: { items: { jus_citron_papier: .2 }, ctx: { sec: true }, attendu: ['encre_citron'] } });
  maison({ id: 'plastique_lait', titre: 'Le plastique de lait', niveau: 1, duree_min: 15, resume: 'Transforme du lait et du vinaigre en une pâte à modeler qui durcit.',
    materiel: ['verre', 'bol', 'cuillere', 'reactif:lait', 'reactif:vinaigre'],
    liste_courses: ['1 verre de lait entier', '4 cuillères à soupe de vinaigre blanc', 'un bol', 'une passoire', 'du papier absorbant'],
    etapes: ['Fais chauffer le lait au micro-ondes, avec un adulte, jusqu’à ce qu’il soit très chaud (sans bouillir).', { texte: 'Ajoute le vinaigre en remuant : des grumeaux se forment.', verifie: { regle: 'lait_vinaigre', T: { min: 45 } } }, 'Égoutte, presse dans du papier absorbant, et moule la pâte.'],
    observe: 'Le lait se sépare en grumeaux blancs et en petit lait jaune. La pâte durcit en séchant.', pourquoi: 'L’acide fait coller les protéines du lait (la caséine) entre elles, comme du fromage frais.',
    histoire: 'Vers 1900, la « galalithe » était fabriquée ainsi : on en faisait des boutons et des peignes.', securite: [ADULTE_CHAUD, 'Ne mange pas ce plastique.'], mineur_avec_adulte: true,
    essai: { items: { lait: 1.5, vinaigre: .5 }, T: 60, attendu: ['lait_vinaigre'] } });
  maison({ id: 'fluide_maizena', titre: 'Le liquide qui devient solide', niveau: 1, duree_min: 5, resume: 'Mélange de la fécule et de l’eau : tape dessus, elle durcit.',
    materiel: ['bol', 'cuillere', 'reactif:maizena', 'reactif:eau'],
    liste_courses: ['1 bol', '2 verres de fécule de maïs', '1 verre d’eau', 'un peu de colorant (facultatif)'],
    etapes: ['Verse la fécule dans le bol.', { texte: 'Ajoute l’eau petit à petit en mélangeant avec la main.', verifie: { regle: 'oobleck' } }, 'Tape dessus avec le poing, puis laisse ta main s’enfoncer doucement.'],
    observe: 'Quand tu frappes, la pâte devient dure ; si tu la laisses tranquille, elle coule.', pourquoi: 'Les grains d’amidon baignent dans l’eau. Choqués, ils se bloquent entre eux ; doucement, ils glissent.',
    histoire: 'On l’appelle « oobleck », d’après un livre pour enfants du Dr Seuss.', securite: ['Ne verse jamais le mélange dans l’évier : il bouche les tuyaux.'], mineur_avec_adulte: false, essai: { items: { maizena: 1.5, eau: 1 }, attendu: ['oobleck'] } });
  maison({ id: 'cristaux_sel', titre: 'Des cristaux qui poussent', niveau: 1, duree_min: 10, resume: 'Fais pousser de beaux cristaux de sel ou de sucre en quelques jours.',
    materiel: ['verre', 'cuillere', 'bol', 'reactif:eau_chaude', 'reactif:sel'],
    liste_courses: ['1 verre d’eau chaude (adulte)', 'sel (ou sucre) en quantité : jusqu’à ce qu’il ne se dissolve plus', '1 ficelle et un crayon', '1 bocal propre'],
    etapes: ['Dissous du sel dans de l’eau chaude jusqu’à ce qu’il n’en prenne plus.', 'Verse dans un bocal et suspends une ficelle.', { texte: 'Laisse reposer quelques jours à l’abri des secousses.', verifie: { regle: 'sel_evapore', ctx: { long: true } } }],
    observe: 'Des cubes translucides se forment sur la ficelle et au fond.', pourquoi: 'En s’évaporant, l’eau ne peut plus garder tout le sel : il se range en cristaux réguliers. Avec du sucre, tu obtiens du sucre candi.',
    histoire: 'Les marais salants fabriquent le sel de cette façon depuis plus de 3 000 ans.', securite: [ADULTE_CHAUD, 'Ne goûte pas les cristaux.'], mineur_avec_adulte: true,
    essai: { items: { sel: .8, eau_chaude: 1.5 }, ctx: { long: true }, attendu: ['sel_evapore'] } });
  maison({ id: 'chromato_feutre', titre: 'Les couleurs cachées du feutre', niveau: 1, duree_min: 15, resume: 'L’eau fait monter les pigments dans le papier : l’encre noire se sépare.',
    materiel: ['verre', 'reactif:feutre', 'reactif:eau'],
    liste_courses: ['1 filtre à café ou du papier absorbant', '1 feutre noir lavable', '1 verre', 'un peu d’eau'],
    etapes: ['Trace un point de feutre à 2 cm du bas d’une bande de papier.', 'Pose le bas dans le verre avec un peu d’eau, sans toucher le point.', { texte: 'Regarde l’eau monter : les couleurs se séparent.', verifie: { regle: 'chromato', ctx: { papier: true } } }],
    observe: 'Des bandes jaune, rose et bleue se détachent de la tache noire.', pourquoi: 'L’eau monte dans le papier et entraîne chaque pigment plus ou moins vite selon sa taille.',
    histoire: 'La chromatographie a été inventée par le botaniste Mikhaïl Tswett pour séparer les pigments des feuilles.', securite: ['Utilise un feutre non toxique et lavable.'], mineur_avec_adulte: false, essai: { items: { feutre: .2, eau: .5 }, ctx: { papier: true }, attendu: ['chromato'] } });
  maison({ id: 'oeuf_vinaigre', titre: 'L’œuf sans coquille', niveau: 1, duree_min: 5, resume: 'Un œuf dans du vinaigre perd sa coquille et devient une balle souple.',
    materiel: ['verre', 'reactif:oeuf', 'reactif:vinaigre'],
    liste_courses: ['1 œuf cru', '1 verre de vinaigre blanc', 'un couvercle'],
    etapes: ['Pose délicatement l’œuf dans le verre et recouvre-le de vinaigre.', { texte: 'Regarde les bulles apparaître sur la coquille.', verifie: { regle: 'vinaigre_oeuf' } }, 'Attends une journée : la coquille a disparu.'],
    observe: 'Des bulles couvrent la coquille ; au bout d’un jour, l’œuf est translucide et rebondit un peu.', pourquoi: 'La coquille est faite de calcaire (du carbonate de calcium) que l’acide du vinaigre dissout en libérant du gaz carbonique.',
    histoire: 'Les coquilles de mer et les stalactites contiennent le même calcaire.', securite: ['Lave-toi les mains après avoir touché l’œuf cru.', 'Ne mange pas l’œuf.'], mineur_avec_adulte: false, essai: { items: { vinaigre: 1, oeuf: 1 }, attendu: ['vinaigre_oeuf'] } });
  maison({ id: 'lampe_lave', titre: 'La lampe à lave maison', niveau: 1, duree_min: 5, resume: 'Des bulles colorées montent et descendent dans l’huile.',
    materiel: ['bouteille', 'reactif:huile', 'reactif:eau', 'reactif:colorant_rouge', 'reactif:comprime'],
    liste_courses: ['1 bouteille transparente', '2/3 d’huile de tournesol', '1/3 d’eau', 'quelques gouttes de colorant', '1 comprimé effervescent'],
    etapes: ['Remplis la bouteille aux deux tiers d’huile, puis ajoute l’eau et le colorant.', { texte: 'Casse un comprimé effervescent en morceaux et laisse-le tomber.', verifie: { regle: 'lampe_lave' } }],
    observe: 'Des bulles de couleur montent, éclatent, et retombent lentement.', pourquoi: 'L’eau colorée et l’huile ne se mélangent pas. Le gaz du comprimé s’accroche aux gouttes d’eau et les fait remonter.',
    histoire: 'La lampe à lave a été inventée en 1963 par un Britannique qui regardait un œuf bouillir dans un sablier.', securite: ['Ne ferme pas la bouteille quand ça pétille.'], mineur_avec_adulte: false, essai: { items: { huile: 3, eau: 1, colorant_rouge: .05, comprime: .5 }, attendu: ['lampe_lave'] } });
  maison({ id: 'ballon_levure', titre: 'Le ballon qui gonfle seul', niveau: 1, duree_min: 10, resume: 'La levure mange du sucre et rejette un gaz qui gonfle un ballon.',
    materiel: ['bouteille', 'cuillere', 'reactif:levure', 'reactif:sucre', 'reactif:eau_chaude'],
    liste_courses: ['1 petite bouteille', '1 sachet de levure sèche', '2 cuillères à soupe de sucre', '1 verre d’eau tiède', '1 ballon de baudruche'],
    etapes: ['Mélange eau tiède, sucre et levure dans la bouteille.', { texte: 'Enfile le ballon sur le goulot et attends un quart d’heure.', verifie: { regle: 'ballon_levure', ctx: { ferme: 'ballon' } } }],
    observe: 'La mousse se forme et le ballon se gonfle tout seul.', pourquoi: 'La levure est un être vivant qui respire en mangeant le sucre : elle dégage du gaz carbonique.',
    histoire: 'La même levure fait gonfler le pain et fermenter la bière.', securite: [ADULTE_CHAUD, 'Ne bouche jamais hermétiquement : le ballon doit pouvoir s’étirer.'], mineur_avec_adulte: true,
    essai: { items: { levure: .3, sucre: .5, eau_chaude: 1 }, ctx: { ferme: 'ballon' }, T: 35, attendu: ['ballon_levure'] } });
  maison({ id: 'lait_magique', titre: 'Le lait magique', niveau: 1, duree_min: 5, resume: 'Du colorant dans du lait, une goutte de savon : tourbillon de couleurs.',
    materiel: ['bol', 'reactif:lait', 'reactif:colorant_rouge', 'reactif:colorant_bleu', 'reactif:colorant_jaune', 'reactif:liquide_vaisselle'],
    liste_courses: ['1 assiette creuse', 'du lait entier', 'colorants alimentaires', '1 coton-tige', 'liquide vaisselle'],
    etapes: ['Verse le lait dans l’assiette et dépose quelques gouttes de colorants.', { texte: 'Touche le lait avec un coton-tige trempé dans du liquide vaisselle.', verifie: { regle: 'lait_magique' } }],
    observe: 'Les couleurs fuient et tournoient en spirales pendant plusieurs minutes.', pourquoi: 'Le savon casse la tension de surface du lait (la « peau » élastique qui tient sa surface) : le liquide est tiré dans tous les sens et entraîne les colorants.',
    histoire: 'La tension de surface est la raison pour laquelle certains insectes marchent sur l’eau.', securite: ['Ne bois pas le lait coloré.'], mineur_avec_adulte: false, essai: { items: { lait: 1.5, colorant_rouge: .05, liquide_vaisselle: .1 }, attendu: ['lait_magique'] } });
  maison({ id: 'raisins_danse', titre: 'Les raisins qui dansent', niveau: 1, duree_min: 5, resume: 'Des raisins secs montent et descendent dans de l’eau gazeuse.',
    materiel: ['verre', 'reactif:eau_gazeuse', 'reactif:raisin'],
    liste_courses: ['1 verre d’eau gazeuse bien pétillante', '5 raisins secs'],
    etapes: ['Verse l’eau gazeuse dans le verre.', { texte: 'Laisse tomber les raisins secs.', verifie: { regle: 'raisins_danse' } }],
    observe: 'Les raisins coulent, se couvrent de bulles, remontent, puis redescendent.', pourquoi: 'Les bulles de gaz s’accrochent aux raisins et les rendent plus légers que l’eau. À la surface, elles éclatent et le raisin redescend.',
    histoire: 'Même principe que les flotteurs des plongeurs ou le ballast d’un sous-marin.', securite: [], mineur_avec_adulte: false, essai: { items: { eau_gazeuse: 2, raisin: .5 }, attendu: ['raisins_danse'] } });
  maison({ id: 'glace_sel', titre: 'Plus froid que la glace', niveau: 1, duree_min: 5, resume: 'Du sel sur des glaçons : la température plonge et le verre givre.',
    materiel: ['bol', 'verre', 'reactif:glace', 'reactif:sel'],
    liste_courses: ['1 bol de glaçons', '3 cuillères à soupe de sel', '1 verre d’eau', '1 thermomètre (facultatif)'],
    etapes: ['Mets des glaçons dans un bol et pose-y un verre d’eau.', { texte: 'Saupoudre de sel et remue.', verifie: { regle: 'glace_sel' } }],
    observe: 'Les glaçons fondent, le dehors du bol givre et l’eau du verre se refroidit.', pourquoi: 'Le sel fait fondre la glace en lui prenant de la chaleur : le mélange descend jusqu’à environ −20 °C.',
    histoire: 'On s’en servait pour faire des glaces avant l’invention du congélateur.', securite: ['Ne touche pas longtemps le mélange très froid avec la peau nue.'], mineur_avec_adulte: false, essai: { items: { glace: 2, sel: .6 }, attendu: ['glace_sel'] } });
})(typeof window !== 'undefined' ? window : globalThis);
