/* La Compagnie du Grenier — catalogue (données seules). Voir PAPIER.md.
   Unités : cm, s, masse en g, force (traction) en g-force, vitesses en cm/s. */
(function (racine) {
'use strict';
var GR = racine.GR = racine.GR || {};
var C = GR.catalogue = {};

/* ───────── 1. PIÈCES À POSER ─────────
   [id, nom, [long, prof, haut], ce qu'elle fait, étage 1|2|3, priorité 1|2|3, quand[], actions[]]
   quand  : déclencheurs que la pièce peut émettre (voir C.declencheurs)
   actions: actions qu'elle sait recevoir (voir C.actions) */
C.familles = [
 ['voies','Voies et pièces spéciales'], ['gares','Gares et bâtiments'], ['ponts','Ponts et passages'],
 ['nature','Nature'], ['detournes','Objets détournés'], ['mecanismes','Mécanismes et déclencheurs'],
 ['musique','Musique'], ['vies','Petites vies'], ['blagues','Blagues']
];
var P = {};
P.voies = [
 ['gare','Quai de gare',[40,8,3],'Le train s\'arrête, les voyageurs montent, il repart.',1,1,['arrive','repart'],['repart','arrete']],
 ['butoir','Butoir à ressort',[5,5,4],'Arrête net en bout de voie, avec un boïng.',1,1,['passe'],[]],
 ['depot','Dépôt à trois portes',[30,20,14],'Range les trains ; la porte s\'ouvre et le train choisi sort.',1,1,['arrive','repart'],['repart']],
 ['aiguille','Aiguillage',[16,8,2],'Envoie à gauche ou à droite ; se touche du doigt.',1,1,['passe'],['aiguille']],
 ['passage','Passage à niveau',[10,14,9],'Barrières qui tombent, cloche, les gens attendent.',1,1,['passe'],['barriere','cloche']],
 ['boucle','Boucle verticale',[36,8,34],'Le train fait le tour, tête en bas. Trop lent : il tombe.',1,1,['passe'],[]],
 ['helice','Hélice',[36,36,10],'Monte d\'un étage en tournant, sans pente folle.',1,1,[],[]],
 ['tremplin','Tremplin',[16,8,7],'Le train décolle. Pense à prévoir l\'atterrissage.',1,1,['envol'],[]],
 ['pont-levis','Pont-levis',[18,8,14],'Se lève ; le train attend (ou saute, en mode N\'importe quoi).',2,1,['passe'],['lever','baisser']],
 ['ascenseur','Ascenseur à trains',[18,10,40],'Emporte la loco et un wagon vers l\'étage choisi.',1,1,['arrive','repart'],['monter','descendre']],
 ['croix','Croisement à niveau',[10,10,2],'Deux voies se croisent ; les trains se cèdent le passage.',1,1,['passe'],[]],
 ['demi-tour','Plaque tournante',[20,20,3],'Retourne la loco et la renvoie sur la voie choisie.',2,2,['arrive','repart'],['tourner']],
 ['rebroussement','Voie de rebroussement',[30,6,3],'Le train entre, l\'aiguille change, il repart à l\'envers.',2,2,['arrive'],['demi-tour']],
 ['triage','Faisceau de triage',[60,30,4],'Décroche les wagons un par un et les range par couleur.',3,2,['arrive','plein'],['decroche','attelle']],
 ['bosse','Bosse de gravité',[30,8,8],'Les wagons lâchés roulent tout seuls vers leur voie.',2,3,['passe'],['decroche']],
 ['vrille','Vrille',[40,10,14],'Un tonneau complet sur toi-même. Pas sans vitesse.',2,2,['passe'],[]],
 ['plafond','Voie pendue',[20,6,5],'Le train roule sous la poutre, à crémaillère ou à fond.',2,2,[],[]],
 ['cremaillere','Crémaillère',[16,8,3],'Accroche la roue dentée : pentes raides et plafond sans chute.',2,2,[],[]],
 ['canon','Canon à locomotives',[21,17,14],'Charge le train et le tire. Boum, confettis.',2,2,['envol'],['tirer']],
 ['telepherique','Câble de téléphérique',[52,10,41],'Soulève un wagon et le dépose au bout du fil.',2,3,['arrive','repart'],['monter']],
 ['frein','Rail freineur',[14,6,2],'Ralentit doucement avec un petit crissement.',2,1,['passe'],['ralentit']],
 ['elan','Rail à élan',[14,6,2],'Donne un grand coup de pied au train (pour les boucles).',2,1,['passe'],['accelere']],
 ['huile','Rail huilé',[12,6,1],'Plus d\'adhérence : les roues patinent en chantant.',2,2,['passe'],[]],
 ['joint','Vieux joint de rail',[3,6,1],'Clac-clac. Le wagon sursaute, le contenu aussi.',1,2,['passe'],[]]
];
P.gares = [
 ['halte','Halte en planches',[14,8,10],'Arrêt court ; une seule valise attend.',1,1,['arrive','repart'],['arrete','repart']],
 ['grande-gare','Grande gare à horloge',[36,16,20],'Les voyageurs affluent ; l\'horloge sonne les heures.',1,1,['arrive','heure'],['cloche','lumiere']],
 ['marquise','Marquise en verre',[30,10,11],'Abrite le quai ; la pluie tambourine dessus.',1,2,[],[]],
 ['maison','Maison de carton',[12,10,12],'Un habitant sort quand un train passe ; lumière le soir.',1,1,['passe'],['lumiere']],
 ['chalet','Chalet à balcon',[14,12,14],'Fume l\'hiver ; quelqu\'un secoue un tapis au balcon.',1,2,[],['lumiere']],
 ['immeuble','Immeuble étroit',[10,10,18],'Chaque fenêtre s\'allume à son rythme la nuit.',1,2,['nuit'],['lumiere']],
 ['boulangerie','Boulangerie',[14,10,11],'Sort du pain chaud ; les voyageurs font la queue.',1,1,['arrive'],['charge']],
 ['cafe','Café à terrasse',[18,12,11],'On y attend son train en buvant. Rires quand ça déraille.',1,2,['deraille'],['lumiere']],
 ['mairie','Mairie à drapeau',[18,14,18],'Le drapeau claque ; un discours quand un train inaugural passe.',1,2,['passe'],['cloche']],
 ['clocher','Clocher',[10,10,24],'Sonne les heures, et un carillon au train du dimanche.',1,1,['heure'],['cloche']],
 ['ecole','École',[20,14,12],'Récréation : les enfants courent le long de la voie.',1,2,['heure'],[]],
 ['usine','Usine à biscuits',[24,16,18],'Produit des caisses que les wagons emportent.',2,1,['plein'],['charge']],
 ['scierie','Scierie',[22,14,13],'Scie des troncs en planches à charger.',2,2,['plein'],['charge']],
 ['mine','Mine au treuil',[20,14,20],'Remplit les tombereaux de cailloux brillants.',2,2,['plein'],['charge']],
 ['silo','Silo à grain',[10,10,22],'Vide une pluie de grain dans la trémie.',2,1,['passe','plein'],['charge','decharge']],
 ['quai-fret','Quai à marchandises',[32,10,6],'Grue et palettes : charge ou décharge ce qui s\'arrête.',2,1,['arrive'],['charge','decharge']],
 ['caserne','Caserne de pompiers',[18,14,14],'Sort le camion quand un truc fume trop.',2,2,['deraille'],['eau','appelle-grue']],
 ['atelier','Atelier du mécano',[20,14,12],'Répare, repeint et fait vapeur dans le dépôt.',2,3,['arrive'],['fumee']],
 ['chateau-eau','Château d\'eau',[10,10,24],'La loco boit ; on entend le glouglou.',1,1,['arrive'],['eau']],
 ['cabine-aiguillage','Poste d\'aiguillage',[14,8,18],'Un petit cheminot tire les leviers que tes cartes commandent.',3,1,['aiguille'],['aiguille']],
 ['phare','Phare de grenier',[8,8,30],'Balaie la pièce ; sa lumière sert de déclencheur.',2,3,['nuit'],['lumiere']],
 ['camping','Camping de toile',[20,14,7],'Feux de camp ; les campeurs saluent le train de nuit.',1,3,['nuit'],['lumiere']]
];
P.ponts = [
 ['treteau','Pont sur tréteaux',[20,8,12],'Bois qui grince sous les lourds.',1,1,['passe'],[]],
 ['arche','Arche de pierre',[30,8,14],'Solide et calme ; l\'écho répète le sifflet.',1,1,['passe'],[]],
 ['regle','Pont en règle d\'écolier',[30,8,3],'Relie deux meubles ; vibre au milieu.',1,1,['passe'],[]],
 ['treillis','Pont en treillis métal',[32,9,14],'Claquements de fer et triangles rouges.',1,2,['passe'],[]],
 ['suspendu','Pont suspendu de ficelle',[50,8,20],'Se balance : le train tangue, les voyageurs aussi.',2,2,['passe'],[]],
 ['tournant','Pont tournant',[30,30,8],'Pivote pour laisser passer les bateaux.',2,3,['passe'],['tourner']],
 ['tunnel-portail','Portail de tunnel',[10,4,12],'Habille l\'entrée du tunnel ; fumée qui sort au passage.',1,1,['passe'],['fumee']],
 ['tunnel-botte','Tunnel dans une botte',[25,13,27],'Le train entre par le talon et ressort par le trou de souris, au bout du pied.',1,1,['passe'],[]],
 ['tunnel-manche','Manche de pull',[30,10,10],'Tunnel tout mou ; ça sent la lavande.',1,2,['passe'],[]],
 ['tunnel-livre','Tunnel de livres',[18,14,12],'Trois romans ouverts en toit ; bruit de pages.',1,1,['passe'],[]],
 ['tunnel-cactus','Tunnel à chaussette trouée',[16,9,10],'On voit le train par le trou du gros orteil.',1,3,['passe'],[]],
 ['aqueduc','Aqueduc de gouttes',[40,6,16],'Fait couler une rivière par-dessus la voie.',2,3,[],['eau']],
 ['passerelle','Passerelle piétonne',[6,20,12],'Les gens traversent la voie au-dessus de la vapeur.',1,2,['passe'],[]],
 ['gue','Gué à cailloux',[14,12,2],'Le train éclabousse en passant.',1,2,['passe'],['eau']],
 ['viaduc-dominos','Viaduc de dominos',[36,8,16],'Tient... sauf si le chat passe.',2,2,['passe','chat'],[]],
 ['pont-casse','Pont trop court',[20,8,12],'Un trou de 6 au milieu. Il faut de l\'élan.',2,2,['envol'],[]],
 ['porte-ville','Porte de ville',[14,6,16],'Deux tours ; on salue le train.',1,3,['passe'],[]]
];
P.nature = [
 ['arbre-eponge','Arbre en éponge',[6,6,10],'Bruisse au passage, perd deux feuilles en automne.',1,1,['passe','saison'],[]],
 ['sapin','Sapin de maquette',[6,6,12],'Secoue sa neige quand ça siffle tout près.',1,1,['siffle'],[]],
 ['pommier','Pommier',[10,10,11],'Les pommes tombent ; un wagon peut les ramasser.',2,2,['passe'],['lache']],
 ['saule','Saule au bord de l\'eau',[14,14,14],'Trempe ses branches dans la rivière.',1,2,[],[]],
 ['buisson','Buisson moussu',[5,5,3],'Un lapin en sort parfois.',1,1,['passe'],[]],
 ['fleurs','Massif de fleurs',[8,8,2],'S\'ouvre au soleil, se ferme la nuit.',1,2,['jour','nuit'],[]],
 ['champ-ble','Champ de blé',[18,18,4],'Ondule au passage du train.',1,2,['passe'],[]],
 ['potager','Potager',[14,10,3],'Les habitants récoltent et chargent le wagon.',2,2,['plein'],['charge']],
 ['rocher','Rocher',[9,9,8],'Peut tomber sur la voie si on le pousse.',1,2,['touche'],['lache']],
 ['grotte','Grotte à cristaux',[16,14,12],'Les cristaux tintent quand le train passe.',2,3,['passe'],['lumiere']],
 ['mare','Mare à canards',[18,18,1],'Les canards traversent la voie à la queue leu leu.',1,1,['passe'],[]],
 ['volcan-mini','Petit volcan de pâte',[18,18,16],'Crache des paillettes sur commande, rien de chaud.',2,2,['heure'],['feu-artifice','fumee']],
 ['cascade','Source de cascade',[4,4,2],'Fait couler l\'eau du haut d\'un meuble.',1,1,[],['eau']],
 ['moulin-eau','Moulin à eau',[14,12,14],'Sa roue actionne ce qu\'on lui attache.',2,2,['plein'],['charge']],
 ['nuage','Nuage en coton sur fil',[14,9,8],'Pleut ou neige au-dessus d\'un coin choisi.',2,2,['pluie'],['neige','eau']],
 ['lune','Lune en papier',[10,2,10],'Se lève au plafond et passe la pièce en nuit.',2,2,['nuit'],['nuit','jour']],
 ['fumerolle','Source de fumée',[3,3,2],'Panache de coton, pour les cheminées et les mystères.',2,3,[],['fumee']]
];
P.detournes = [
 ['botte','Vieille botte-maison',[16,9,18],'Une famille de souris y habite, lumière au talon.',1,1,['nuit'],['lumiere']],
 ['assiette-lac','Lac dans une assiette',[30,30,3],'Vrai lac avec vaguelettes et un bateau de coquille de noix.',1,1,['passe'],['eau']],
 ['theiere','Théière fontaine',[14,10,14],'Verse de l\'eau dans la rivière ; siffle quand elle bout.',2,1,['heure'],['eau','siffle','fumee']],
 ['boite-chaussures','Boîte à chaussures',[32,18,12],'Grotte, hangar ou gare selon la porte découpée.',1,1,[],[]],
 ['crayon-poteau','Crayon-poteau',[2,2,16],'Porte une lampe ou un fanion.',1,1,['passe'],['lumiere']],
 ['bougie','Bougie dans un pot',[4,4,8],'S\'allume la nuit ; fait fondre la neige autour.',2,2,['nuit'],['lumiere']],
 ['lampe-poche','Lampe de poche',[16,5,5],'Projecteur que le train déclenche.',2,1,['passe'],['lumiere']],
 ['ressort','Ressort de matelas',[8,8,12],'Catapulte un wagon léger en l\'air.',2,2,['passe'],['tirer']],
 ['yoyo','Yoyo-barrière',[6,6,14],'Descend et remonte devant la voie.',2,3,[],['barriere']],
 ['domino','File de dominos',[24,4,4],'La loco pousse le premier, le dernier fait quelque chose.',2,1,['touche','passe'],['tomber']],
 ['bille-goutte','Bille et goulotte',[30,6,12],'Relâche une bille qui roule jusqu\'à un autre déclencheur.',2,1,['bille'],['lache']],
 ['de-geant','Dé géant',[7,7,7],'Lancé à chaque passage : aiguille au hasard.',3,2,['passe'],['hasard']],
 ['reveil','Réveil à clochettes',[10,6,12],'Sonne à l\'heure choisie ; tout le village se réveille.',3,1,['heure'],['cloche']],
 ['sablier','Sablier',[5,5,10],'Retient un train le temps d\'un sable qui coule.',3,2,['plein'],['arrete','repart']],
 ['tambour','Tambour de machine',[12,12,10],'Fait tourner les wagons qu\'on y met.',2,3,['plein'],['tourner']],
 ['ventilateur','Ventilateur de poche',[10,5,14],'Souffle : la vapeur part de travers, les chapeaux aussi.',2,2,[],['souffler']],
 ['aimant','Aimant en fer à cheval',[7,3,7],'Arrête ou tire les wagons en métal.',2,2,['passe'],['arrete','attelle']],
 ['tasse-tour','Pile de tasses',[9,9,18],'Belle tour ; grosse casse joyeuse si on la heurte.',1,3,['choc'],['lache']],
 ['bouteille-bateau','Bateau en bouteille',[20,8,9],'Le bateau fait un tour quand le train siffle.',1,3,['siffle'],[]],
 ['globe-neige','Boule à neige',[9,9,11],'Secouée, elle fait neiger dans tout le grenier.',2,2,['touche'],['neige']],
 ['roue-velo','Roue de vélo-grande roue',[24,6,26],'Tourne avec ses nacelles en boîtes d\'allumettes.',2,2,['plein'],['tourner']]
];
P.mecanismes = [
 ['pedale','Pédale de rail',[6,6,1],'Signale qu\'un train passe. La base de tout.',2,1,['passe'],[]],
 ['pedale-poids','Bascule à poids',[8,6,1],'Signale seulement les trains lourds.',3,2,['poids'],[]],
 ['pedale-vite','Radar à moustaches',[4,4,7],'Signale un train trop rapide, et fait la grimace.',2,1,['vitesse'],[]],
 ['barriere-auto','Barrière',[10,2,9],'Se baisse ou se lève sur ordre.',2,1,['touche'],['barriere']],
 ['semaphore','Sémaphore',[3,3,14],'Rouge : le train attend. Vert : il file.',2,1,['passe'],['arrete','repart']],
 ['bouton','Gros bouton rouge',[6,6,4],'Toi ou un voyageur appuyez : il se passe quelque chose.',2,1,['touche'],[]],
 ['levier','Levier',[5,4,9],'Deux positions ; commande n\'importe quoi.',2,1,['touche'],[]],
 ['interrupteur','Interrupteur géant',[8,4,10],'Allume ou éteint toute une rue.',2,2,['touche'],['lumiere']],
 ['cellule','Œil électrique',[3,3,9],'Voit passer le train sans le toucher.',2,2,['passe'],[]],
 ['compteur','Compteur à rouleaux',[10,4,9],'Compte les passages ; déclenche au nombre choisi.',3,1,['compte'],['compte','remise']],
 ['minuteur','Minuteur à cuisson',[7,7,7],'Attend un temps choisi, puis sonne.',3,1,['plein'],['demarrer']],
 ['horaire','Tableau des départs',[14,3,12],'Fait partir les trains à l\'heure dite.',3,2,['heure'],['repart']],
 ['aleatoire','Roulette',[9,3,9],'Une fois sur deux (ou trois), choisit à ta place.',3,2,['plein'],['hasard']],
 ['memoire','Ardoise « oui/non »',[8,3,8],'Se souvient d\'un oui ou d\'un non pour les conditions.',3,3,[],['cocher','decocher']],
 ['relais','Ficelle-relais',[4,4,6],'Transporte un signal loin, par une ficelle tendue.',2,2,[],['relais']],
 ['cloche-gare','Cloche de gare',[4,4,11],'Ding : tout le monde sait que ça part.',2,1,['touche'],['cloche']],
 ['corne','Corne de brume',[9,4,6],'Pouêt énorme à l\'approche.',2,3,['passe'],['siffle']],
 ['grue-outil','Grue à remettre',[20,14,30],'Remet sur les rails ce qui a sauté.',1,1,['deraille'],['appelle-grue']],
 ['grue-chargement','Grue de port',[14,14,28],'Attrape une caisse et la pose sur le wagon.',2,2,['arrive','plein'],['charge','decharge']],
 ['tapis-roulant','Tapis roulant',[24,7,8],'Monte des caisses ou des sucres d\'un étage.',2,2,['plein'],['charge']],
 ['feu-artifice','Mortier à paillettes',[8,8,10],'Tire un bouquet quand on le commande.',2,1,[],['feu-artifice']],
 ['appareil-photo','Appareil photo',[9,6,9],'Flash doux et photo dans le carnet.',2,2,['passe'],['photo']],
 ['gong','Gong de poche',[9,3,12],'BONG. Les pigeons s\'envolent.',2,3,['touche'],['cloche']]
];
P.musique = [
 ['xylo-do','Lame DO',[5,8,2],'Le boudin frappe la lame : note DO.',1,1,['passe'],['musique']],
 ['xylo-re','Lame RÉ',[4.6,8,2],'Note RÉ.',1,1,['passe'],['musique']],
 ['xylo-mi','Lame MI',[4.3,8,2],'Note MI.',1,1,['passe'],['musique']],
 ['xylo-sol','Lame SOL',[3.9,8,2],'Note SOL. Cinq notes : ça sonne toujours joli.',1,1,['passe'],['musique']],
 ['xylo-la','Lame LA',[3.6,8,2],'Note LA.',1,1,['passe'],['musique']],
 ['verre','Verre d\'eau accordé',[4,4,7],'Tinte plus grave s\'il est plein.',2,2,['passe'],['musique']],
 ['clochettes','Arche à clochettes',[10,3,12],'Le toit des wagons les effleure.',1,2,['passe'],['musique']],
 ['peigne','Peigne-harpe',[14,3,6],'Des dents frottées par le wagon : glissando.',2,2,['passe'],['musique']],
 ['boite-rythme','Casseroles-batterie',[20,12,8],'Battements réguliers quand un train passe.',2,2,['passe'],['musique']],
 ['triangle','Triangle pendu',[4,2,8],'Ting.',2,3,['passe'],['musique']],
 ['tuyau','Orgue de tubes en carton',[22,6,18],'La vapeur d\'une loco qui passe le fait chanter.',2,3,['passe'],['musique']],
 ['boite-musique','Boîte à musique',[12,10,8],'Déroule une mélodie tant qu\'on la remonte.',2,2,['arrive'],['musique']],
 ['chef','Petit chef d\'orchestre',[4,4,9],'Donne la mesure : toutes les lames se calent dessus.',3,3,['plein'],['musique']],
 ['phono','Gramophone à pavillon',[10,10,14],'Joue une ritournelle dans le village.',1,2,['arrive','nuit'],['musique']],
 ['guirlande','Guirlande qui chante',[40,2,3],'Ses ampoules s\'allument à chaque note jouée.',2,2,['passe'],['lumiere','musique']]
];
P.vies = [
 ['voyageurs','Bande de voyageurs',[5,4,4],'Attendent à la gare, montent, saluent.',1,1,['arrive'],[]],
 ['chef-gare','Cheffe de gare à sifflet',[2,2,5],'Siffle le départ et agite son drapeau.',1,1,['repart'],['repart']],
 ['cheminot','Cheminot à burette',[2,2,4],'Huile les aiguillages et dit bonjour.',1,2,[],[]],
 ['vache','Vache paisible',[7,4,5],'Broute, puis traverse au pire moment.',1,1,['touche'],[]],
 ['mouton','Moutons (x3)',[10,6,3],'Font la file sur la voie ; le train patiente.',1,2,['passe'],[]],
 ['canard','Canard en chef',[3,2,3],'Mène sa file de canetons à travers le réseau.',1,2,[],[]],
 ['souris','Famille de souris',[4,3,2],'Voyagent dans les wagons vides, en douce.',1,1,['arrive'],[]],
 ['oie','L\'oie sceptique',[5,3,7],'Regarde passer les trains et secoue la tête aux crashs.',1,2,['deraille'],[]],
 ['chien','Chien du village',[5,2,4],'Court après le train et jappe.',1,2,['passe'],[]],
 ['pigeons','Pigeons',[6,6,2],'S\'envolent au sifflet et reviennent.',1,1,['siffle'],['souffler']],
 ['facteur','Factrice à vélo',[5,2,4],'Porte le courrier à la voiture postale.',1,2,['arrive'],['charge']],
 ['pecheur','Pêcheur à la ligne',[3,3,4],'Attrape parfois une surprise dans le lac.',1,1,['plein'],[]],
 ['fanfare','Fanfare de poche',[14,8,5],'Joue quand une locomotive neuve sort du dépôt.',2,2,['repart'],['musique']],
 ['photographe','Photographe timide',[2,2,4],'Photographie la loco que tu préfères.',2,3,['passe'],['photo']],
 ['boulanger','Boulanger',[2,2,4],'Sert le pain aux voyageurs du matin.',1,2,['heure'],['charge']],
 ['dormeur','Dormeur sur un banc',[5,3,3],'Se réveille au sifflet, rate son train.',1,3,['siffle'],[]],
 ['enfants','Deux enfants à cerf-volant',[5,4,9],'Le cerf-volant s\'accroche au dernier wagon.',1,3,['passe'],[]],
 ['maire','Maire à écharpe',[2,2,5],'Inaugure la moindre passerelle avec un discours.',1,3,['passe'],['cloche']]
];
P.blagues = [
 ['banane','Peau de banane',[4,3,1],'Sur la voie : la loco patine en tournant sur elle-même.',2,1,['passe'],[]],
 ['matelas','Matelas d\'atterrissage',[20,16,5],'Amortit les sauts ; les wagons rebondissent mollement.',1,1,['atterrit'],[]],
 ['mur-carton','Mur de cartons vides',[30,6,18],'Le train le traverse. PAF. Heureusement vides.',1,1,['choc'],['lache']],
 ['gelee','Bloc de gelée tremblotant',[12,12,10],'Le train s\'y plante et ressort brillant et lent.',2,2,['passe'],['ralentit']],
 ['piano-jouet','Piano qui tombe',[14,8,9],'Suspendu au fil. Tombe à côté, toujours. BLONG.',2,2,['touche'],['lache']],
 ['panneau-faux','Faux panneau « TOUT DROIT »',[5,1,10],'Ment. Les gens y croient ; l\'oie non.',1,2,['passe'],[]],
 ['fausse-voie','Voie peinte sur un mur',[20,2,14],'Le train la prend très au sérieux (mode N\'importe quoi).',3,3,['choc'],[]],
 ['plume','Plume chatouilleuse',[3,3,8],'La loco éternue et crache un gros nuage.',2,2,['passe'],['fumee']],
 ['mouette-pain','Sandwich abandonné',[5,4,2],'Attire les mouettes, les souris, et le chat.',2,2,['chat'],[]],
 ['poivrier','Poivrier géant',[5,5,9],'Atchoum général : tous les wagons sautent d\'un cran.',2,3,['passe'],['hasard']],
 ['bulles','Machine à bulles',[8,6,8],'Un nuage de bulles que le train traverse.',2,2,['passe'],['souffler']],
 ['piege-souris','Tapette sans danger',[8,5,2],'Lance la fromagette-wagon dans les airs.',2,3,['touche'],['tirer']],
 ['confettis','Canon à confettis',[8,4,5],'Fête à chaque arrivée, même ratée.',1,1,['arrive'],['feu-artifice']],
 ['fantome','Drap fantôme',[8,6,14],'Surgit au tunnel et fait « hou » ; tout le monde rit.',2,3,['passe','nuit'],['lumiere']],
 ['tampon-geant','Butoir en chewing-gum',[10,8,6],'Attrape le train, l\'étire, le renvoie.',2,2,['choc'],['demi-tour']]
];
var pieces = [];
Object.keys(P).forEach(function (fam) {
  P[fam].forEach(function (r) {
    pieces.push({ id:r[0], famille:fam, nom:r[1], taille:r[2], fait:r[3], etage:r[4], priorite:r[5],
                  quand:r[6], actions:r[7] });
  });
});
C.pieces = pieces;

/* ───────── 2. CARTES « Quand… alors… » ─────────  [id, dessin, libellé, étage] */
function liste(t) { return t.map(function (r) { return { id:r[0], dessin:r[1], nom:r[2], etage:r[3] }; }); }
C.declencheurs = liste([
 ['passe','roue sur pédale','un train passe ici',2], ['arrive','train + quai','un train arrive',2],
 ['repart','drapeau','un train repart',2], ['touche','doigt','je touche',2], ['siffle','sifflet','ça siffle',2],
 ['nuit','lune','la nuit tombe',2], ['jour','soleil','le jour se lève',2], ['deraille','roues qui volent','ça déraille',2],
 ['choc','étoile','ça tamponne',2], ['envol','ailes','un train décolle',2], ['atterrit','coussin','il atterrit',2],
 ['bille','bille','la bille arrive',2], ['chat','patte','le chat s\'en mêle',2], ['pluie','goutte','il pleut',2],
 ['vitesse','moustaches','plus vite que…',3], ['poids','balance','un train lourd passe',3],
 ['compte','boulier','le compteur atteint…',3], ['heure','horloge','à l\'heure dite',3],
 ['plein','jauge','c\'est prêt / c\'est plein',3], ['saison','feuille','la saison change',3],
 ['aiguille','levier','une aiguille bouge',3]
]);
C.actions = liste([
 ['aiguille','levier','change l\'aiguillage',2], ['arrete','panneau stop','arrête le train',2],
 ['repart','drapeau','fait repartir',2], ['ralentit','escargot','ralentit',2], ['accelere','éclair','fonce',2],
 ['demi-tour','flèche en U','fait demi-tour',2], ['siffle','sifflet','siffle',2], ['lumiere','ampoule','allume/éteint',2],
 ['musique','note','joue une note',2], ['barriere','barrière','baisse/lève la barrière',2], ['cloche','cloche','sonne',2],
 ['lever','pont levé','lève le pont',2], ['baisser','pont baissé','baisse le pont',2],
 ['monter','flèche haut','monte',2], ['descendre','flèche bas','descend',2], ['tirer','canon','tire le canon',2],
 ['lache','main ouverte','lâche ce qu\'elle tient',2], ['tomber','domino','renverse',2],
 ['eau','vague','ouvre l\'eau',2], ['neige','flocon','fait neiger',2], ['fumee','nuage','fume',2],
 ['feu-artifice','bouquet','tire des paillettes',2], ['photo','appareil','prend la photo',2],
 ['appelle-grue','grue','appelle la grue',2], ['charge','caisse +','charge',2], ['decharge','caisse −','décharge',2],
 ['decroche','chaîne ouverte','décroche les derniers wagons',3], ['attelle','chaîne','attelle',3],
 ['tourner','spirale','tourne',3], ['nuit','lune','éteint le ciel',3], ['jour','soleil','rallume le ciel',3],
 ['souffler','éventail','souffle',3], ['relais','ficelle','envoie un signal plus loin',3],
 ['hasard','dé','choisit au hasard',3], ['compte','boulier +','ajoute 1 au compteur',3],
 ['remise','zéro','remet à zéro',3], ['demarrer','sablier','lance le minuteur',3],
 ['cocher','case cochée','note « oui »',3], ['decocher','case vide','note « non »',3]
]);
C.conditions = liste([
 ['train-est','loco','seulement ce train',3], ['wagon-est','wagon','s\'il tire ce wagon',3],
 ['charge','caisse','s\'il est chargé',3], ['vide','boîte vide','s\'il est vide',3],
 ['nuit','lune','seulement la nuit',3], ['compteur','boulier','si le compteur ≥ N',3],
 ['aiguille-a','flèche','si l\'aiguille est de ce côté',3], ['memoire','ardoise','si l\'ardoise dit oui',3],
 ['voie-libre','voie vide','si la voie est libre',3], ['chat-dort','chat couché','si le chat dort',3],
 ['une-fois-sur','dé','une fois sur N',3], ['au-plus','compte-gouttes','au plus N fois',3],
 ['apres','sablier','après N secondes',3]
]);
/* carte = { id, nom, quand:{t, ou, v?}, si:[{t, v}], alors:[{t, ou, v?, delai?}], etage }
   « ou » nomme un rôle (ex. 'pedale') : le joueur relie les rôles en touchant des objets. */
function carte(id, nom, q, si, al, etage, texte) { return { id:id, nom:nom, quand:q, si:si, alors:al, etage:etage, texte:texte }; }
function q(t, ou, v) { return { t:t, ou:ou, v:v }; }
C.cartesExemples = [
 carte('chacun-sa-voie','Chacun sa voie', q('passe','pedale'), [], [q('aiguille','aiguillage','alterner')], 2, 'À chaque passage, l\'aiguillage change de côté.'),
 carte('le-passage','Le passage à niveau', q('passe','pedale'), [], [q('barriere','barriere','basse'), q('cloche','cloche')], 2, 'Le train approche : la barrière tombe.'),
 carte('bonsoir','Bonsoir le village', q('nuit',null), [], [q('lumiere','rue','on')], 2, 'La nuit tombe, les fenêtres s\'allument.'),
 carte('salut-phare','Le phare salue', q('siffle',null), [], [q('lumiere','phare','clignoter')], 2, 'Un coup de sifflet, le phare répond.'),
 carte('arrivee-fete','Arrivée en fanfare', q('arrive','gare'), [], [q('feu-artifice','mortier'), q('musique','fanfare')], 2, 'La gare fête chaque arrivée.'),
 carte('boucle-elan','Élan de boucle', q('passe','pedale'), [], [q('accelere','elan')], 2, 'Juste avant la boucle : hop, de la vitesse.'),
 carte('ramassage','Tournée des pommes', q('arrive','quai'), [], [q('charge','quai'), {t:'repart', ou:'train', delai:4}], 2, 'On charge, on repart.'),
 carte('pont-bateau','Le bateau passe', q('plein','minuteur'), [{t:'voie-libre', v:'pont'}], [q('lever','pont'), {t:'baisser', ou:'pont', delai:6}], 3, 'De temps en temps, le pont se lève, seulement si c\'est libre.'),
 carte('tous-les-trois','Un wagon de plus', q('compte','compteur',3), [], [q('attelle','depot'), q('remise','compteur')], 3, 'Tous les trois tours, le train gagne un wagon.'),
 carte('eternuement','La loco s\'enrhume', q('passe','plume'), [{t:'une-fois-sur', v:3}], [q('fumee','train'), q('siffle','train')], 3, 'Une fois sur trois : ATCHOUM, et un nuage énorme.'),
 carte('douche','La douche du maire', q('passe','pedale'), [{t:'train-est', v:'le premier train'}], [q('eau','theiere'), {t:'cloche', ou:'mairie', delai:1}], 3, 'La théière arrose la mairie pendant le discours.'),
 carte('chat-gendarme','Le chat chef de gare', q('chat',null), [{t:'chat-dort', v:false}], [q('arrete','train'), q('siffle','train'), {t:'repart', ou:'train', delai:3}], 2, 'Le chat regarde un train : il s\'arrête poliment, puis file.')
];

/* ───────── 3. MATÉRIEL ─────────
   Une loco = { chassis, chaudiere, moteur, cabine, cheminee, roues, tampons, attelage, couleurs:[c1,c2,c3], numero, charge }
   Chaque pièce : masse (g), h = hauteur ajoutée au centre de gravité (cm). */
function pc(t, cles) { return t.map(function (r) { var o = {}; cles.forEach(function (k, i) { o[k] = r[i]; }); return o; }); }
C.parties = {
 chassis: pc([
  ['court','Châssis trapu',50,0,10,'Tourne serré, sautille aux joints.'],
  ['long','Long châssis',90,0,15,'Stable et majestueux, rechigne dans les virages serrés.'],
  ['surbaisse','Châssis surbaissé',70,-0.5,13,'Presque impossible à verser.'],
  ['baignoire','Baignoire à pattes',80,0.3,12,'Clapote ; verse de l\'eau dans les virages.'],
  ['planche','Planche à roulettes',20,-0.4,10,'Léger, nerveux, imprévisible.'],
  ['bogies','Double chariot',110,0,18,'Suit les courbes comme un serpent.']
 ], ['id','nom','masse','h','longueur','conduite']),
 chaudiere: pc([
  ['ronde','Chaudière ronde',90,1.0,1.0,'La classique.'],
  ['grosse','Grosse marmite',160,1.3,1.4,'Puissante, longue à chauffer.'],
  ['fine','Chaudière fine',60,0.8,0.8,'Chauffe vite, s\'essouffle en côte.'],
  ['theiere','Théière',70,1.6,0.9,'Siffle toute seule à pleine vapeur ; tient mal la courbe.'],
  ['caisse','Caisson diesel',140,1.0,1.2,'Ronronne, ne s\'essouffle jamais.'],
  ['nez','Nez profilé',100,0.7,1.1,'Fend l\'air : plus rapide en ligne droite.'],
  ['tonneau','Tonneau cerclé',120,1.1,1.0,'Glougloute ; une bonne réserve.']
 ], ['id','nom','masse','h','kPuissance','conduite']),
 moteur: pc([
  ['vapeur','Moteur à vapeur',60,120,70,45,'Met en route en douceur, l\'effort monte avec la pression.'],
  ['diesel','Moteur diesel',80,160,100,40,'Lent à lancer, puis tire sans broncher.'],
  ['electrique','Moteur électrique',50,100,80,60,'Démarrage instantané ; coupé, plus rien.'],
  ['ressort','Ressort à clef',30,90,60,55,'Fonce puis faiblit ; se remonte du doigt.'],
  ['souffle','Ventilateur',20,40,40,50,'Pousse sans toucher les roues : ne patine jamais.'],
  ['fusee','Fusée de fête',40,300,260,120,'Explosion de vitesse, puis plus rien. Ne freine pas.'],
  ['souris','Roue à souris',25,45,30,20,'Lent, obstiné, couine dans les côtes.']
 ], ['id','nom','masse','force','puissance','vmax','conduite']),
 cabine: pc([
  ['ouverte','Cabine ouverte',20,0.4,1.0,'Le conducteur salue et prend la pluie.'],
  ['fermee','Cabine fermée',35,0.8,0.95,'Confort, lumière le soir.'],
  ['haute','Tourelle',40,1.6,0.9,'Belle vue, verse facilement.'],
  ['profil','Cabine fuyante',30,0.5,1.12,'Va plus vite, voit moins bien.'],
  ['parasol','Parasol',8,1.2,0.92,'S\'envole à la première vitesse.'],
  ['tasse','Tasse à café',45,1.1,0.9,'Ça déborde dans les virages.'],
  ['chapeau','Chapeau melon',12,0.9,0.96,'Chic. S\'envole au sifflet.']
 ], ['id','nom','masse','h','kVitesse','conduite']),
 cheminee: pc([
  ['droite','Tuyau droit',8,0.5,'tchouf','Fumée en boules.'],
  ['evasee','Cône à étincelles',12,0.6,'flop','Fumée en champignon.'],
  ['haute','Haute cheminée',20,1.3,'pouf','Fumée très haut, accroche les tunnels.'],
  ['double','Deux pipes',14,0.6,'tchou-tchou','Fumée en alternance.'],
  ['entonnoir','Entonnoir à bulles',10,0.6,'bloub','Des bulles au lieu de fumée.'],
  ['bouilloire','Bec de bouilloire',12,0.8,'sifflement','Siffle en haut des côtes.'],
  ['aucune','Sans cheminée',0,0,'','Pour les électriques et les rêveurs.']
 ], ['id','nom','masse','h','bruit','conduite']),
 roues: pc([
  ['petites','Petites roues',40,0.35,1.2,0.7,'Grimpe et démarre fort, pas vite.'],
  ['moyennes','Roues moyennes',55,0.30,1.0,1.0,'Le compromis honnête.'],
  ['grandes','Grandes roues',70,0.24,0.8,1.35,'Rapide, patine au démarrage.'],
  ['dentees','Roues dentées',65,0.90,1.1,0.6,'Accroche la crémaillère, les plafonds et les pentes.'],
  ['gommes','Pneus de gomme',35,0.55,1.0,0.85,'Ne patine presque jamais, silencieux.'],
  ['carrees','Roues carrées',60,0.50,0.9,0.5,'Bang bang bang. Comique et lent.'],
  ['bobines','Bobines de fil',25,0.28,0.9,0.9,'Laisse un fil derrière.']
 ], ['id','nom','masse','adherence','kForce','kVitesse','conduite']),
 tampons: pc([
  ['ronds','Tampons ronds',6,0.6,'Choc poli.'], ['ressort','Gros ressorts',10,0.9,'Boïng : rebond joyeux.'],
  ['chasse','Chasse-vaches',18,0.4,'Écarte les obstacles.'], ['mousse','Bouées',4,0.8,'Choc tout doux.'],
  ['poings','Gants de boxe',12,1.0,'Envoie les wagons voler.']
 ], ['id','nom','masse','rebond','conduite']),
 attelage: pc([
  ['crochet','Crochet',3,0.3,400,'Tient ; casse au gros choc.'], ['chaine','Chaîne molle',5,1.2,600,'Les wagons se tassent et se tendent.'],
  ['aimant','Aimant',4,0.15,200,'S\'attache en glissant, lâche dans les vrilles.'], ['elastique','Élastique',2,2.0,150,'Rebonds et coups de fouet.'],
  ['barre','Barre rigide',8,0.05,900,'Ne lâche jamais, se plaint en courbe.']
 ], ['id','nom','masse','jeu','casse','conduite'])
};
/* Calcul d'un assemblage (le moteur peut l'utiliser tel quel).
   masse = somme ; force = moteur.force × roues.kForce, plafonnée par adherence × masse (patinage) ;
   puissance = moteur.puissance × chaudiere.kPuissance ; vmax = moteur.vmax × roues.kVitesse × cabine.kVitesse ;
   hCG = 2.4 + somme des h (versement en courbe quand v²/R > GR.G × 1,2 / hCG, soit vers 45 à 60 cm/s au rayon 14). */
C.calculer = function (a) {
  function t(cat) { var l = C.parties[cat], i; for (i = 0; i < l.length; i++) if (l[i].id === a[cat]) return l[i]; return l[0]; }
  var ch=t('chassis'), cd=t('chaudiere'), mo=t('moteur'), ca=t('cabine'), ce=t('cheminee'), ro=t('roues'), ta=t('tampons'), at=t('attelage');
  var masse = ch.masse+cd.masse+mo.masse+ca.masse+ce.masse+ro.masse+ta.masse+at.masse;
  var brute = mo.force*ro.kForce, maxAdh = ro.adherence*masse;
  return { masse:masse, force:Math.min(brute, maxAdh), patine:brute>maxAdh, puissance:mo.puissance*cd.kPuissance,
    vmax:mo.vmax*ro.kVitesse*ca.kVitesse*(a.chaudiere==='nez'?1.1:1), adherence:ro.adherence,
    hCG:2.4+ch.h+cd.h+ca.h*0.5+ce.h*0.3, longueur:ch.longueur };
};

/* 24 locomotives prêtes : [id, nom, chassis, chaudiere, moteur, cabine, cheminee, roues, tampons, attelage, couleurs, numéro, truc, priorité] */
var L = [
 ['pipelette','La Pipelette','court','ronde','vapeur','ouverte','droite','moyennes','ronds','chaine',['#d9483b','#2f3b4a','#f2c14e'],1,'Siffle deux fois quand elle croise une autre.',1],
 ['grosse-berthe','Grosse Berthe','long','grosse','vapeur','fermee','haute','petites','chasse','crochet',['#2f6d5b','#1f2630','#e9b949'],2,'Démarre comme un éléphant, tire tout.',1],
 ['tortillard','Le Tortillard','court','theiere','vapeur','chapeau','bouilloire','petites','mousse','chaine',['#e78f3b','#f4ead2','#6b8fbf'],3,'Siffle « à l\'heure du thé ».',1],
 ['eclair','L\'Éclair bleu','long','nez','electrique','profil','aucune','grandes','ronds','barre',['#2f74d0','#f5f7fa','#ff5b4a'],4,'Part en un clin d\'œil.',1],
 ['bulldog','Le Bulldog','surbaisse','caisse','diesel','fermee','double','moyennes','chasse','crochet',['#f0b429','#343a40','#d94a38'],5,'Grogne à chaque démarrage.',1],
 ['ficelle','La Ficelle','court','fine','ressort','ouverte','droite','moyennes','ronds','aimant',['#8ac43f','#3a2f28','#ffe9a8'],6,'S\'essouffle : remonte-la au doigt.',1],
 ['mamie','Mamie Vapeur','long','ronde','vapeur','fermee','evasee','moyennes','ressort','chaine',['#7b3f7f','#2b2b33','#e4cfa3'],7,'Fait des ronds de fumée en gare.',2],
 ['flecheuse','La Flèche jaune','long','nez','diesel','profil','aucune','grandes','ressort','barre',['#ffd02f','#1c3d6e','#ffffff'],8,'Gagne les courses, rate les virages.',2],
 ['grimpeuse','La Grimpeuse','court','ronde','vapeur','ouverte','droite','dentees','mousse','crochet',['#c0563c','#59453a','#f5d99a'],9,'Monte aux murs sans ralentir.',1],
 ['baignoire','La Baignoire','baignoire','tonneau','vapeur','parasol','entonnoir','petites','mousse','chaine',['#eef5ff','#4aa3c9','#f4a9b8'],10,'Fait des bulles et éclabousse.',1],
 ['gazelle','La Gazelle','planche','fine','electrique','ouverte','aucune','gommes','ronds','aimant',['#38b6a8','#2a2f3a','#ffd166'],11,'Très nerveuse, saute aux joints.',2],
 ['soupiere','La Soupière','surbaisse','grosse','vapeur','tasse','haute','moyennes','ronds','chaine',['#b5533c','#efe3c8','#2f4858'],12,'Verse de la soupe en courbe.',2],
 ['tonnerre','Tonnerre de Poche','bogies','caisse','diesel','fermee','double','petites','chasse','barre',['#3d5a80','#98c1d9','#ee6c4d'],13,'Tire douze wagons en ronchonnant.',2],
 ['postale','La Postale','court','ronde','vapeur','fermee','droite','grandes','ronds','crochet',['#1d6f4b','#f4d35e','#f95738'],14,'Ramasse le courrier sans s\'arrêter.',2],
 ['lune','La Lune de nuit','long','fine','electrique','haute','aucune','moyennes','mousse','aimant',['#24305e','#a8d0e6','#f8e9a1'],15,'S\'illumine seulement la nuit.',2],
 ['chaussette','La Chaussette','court','tonneau','ressort','chapeau','evasee','bobines','mousse','elastique',['#e63946','#f1faee','#457b9d'],16,'Déroule un fil que le chat adore.',2],
 ['patapouf','Patapouf','bogies','grosse','vapeur','fermee','haute','gommes','poings','chaine',['#6a994e','#bc4749','#f2e8cf'],17,'Jamais de patinage, jamais pressée.',2],
 ['fantome','Le Fantôme','long','nez','souffle','fermee','aucune','gommes','mousse','aimant',['#dfe7ef','#9fb3c8','#6c5ce7'],18,'Glisse sans un bruit.',3],
 ['clac-clac','Clac-Clac','court','caisse','diesel','ouverte','droite','carrees','ressort','crochet',['#ff7f11','#262730','#beff0a'],19,'Sautille. Impossible de rester sérieux.',2],
 ['mille-pattes','Le Mille-pattes','bogies','ronde','vapeur','ouverte','double','petites','ronds','chaine',['#386641','#a7c957','#bc4749'],20,'Quatre paires de bielles qui marchent au pas.',2],
 ['souriciere','La Souricière','planche','fine','souris','parasol','aucune','gommes','mousse','crochet',['#c9a227','#8c5e3c','#f6f1e9'],21,'Tirée par une vraie souris, très sérieuse.',3],
 ['bouillotte','La Bouillotte','surbaisse','theiere','vapeur','fermee','bouilloire','moyennes','mousse','chaine',['#d96c75','#fff0e0','#7d5a5a'],22,'Fait fondre la neige en roulant.',3],
 ['rafale','La Rafale','planche','nez','fusee','profil','aucune','grandes','mousse','barre',['#ef233c','#edf2f4','#2b2d42'],23,'Ne sait que foncer. Accroche-toi.',2],
 ['vieille-dame','La Vieille Dame','long','tonneau','vapeur','haute','evasee','grandes','ronds','chaine',['#5c3d2e','#b85c38','#e0c097'],24,'Très haute : verse avec élégance.',2]
];
function loco(r, rare) {
  return { id:r[0], nom:r[1], assemblage:{ chassis:r[2], chaudiere:r[3], moteur:r[4], cabine:r[5], cheminee:r[6], roues:r[7], tampons:r[8], attelage:r[9] },
           couleurs:r[10], numero:r[11], truc:r[12], priorite:r[13], rare:!!rare };
}
C.locomotives = L.map(function (r) { return loco(r, false); });

/* 40 wagons : [id, nom, longueur, masse (g, vide), chargement, masse charge, comportement, priorité] */
var W = [
 ['voyageurs','Voiture de voyageurs',16,90,'voyageurs',20,'Des visages aux fenêtres ; saluent en gare.',1],
 ['voyageurs-nuit','Voiture-lit',16,110,'dormeurs',20,'Rideaux tirés, ronflements la nuit.',2],
 ['imperiale','Impériale à toit ouvert',16,120,'voyageurs',25,'Deux étages ; penche.',2],
 ['restaurant','Wagon-restaurant',16,130,'serveurs',20,'La vaisselle vole aux chocs.',2],
 ['bagages','Fourgon à bagages',14,80,'valises',40,'Les valises se sauvent si on freine sec.',1],
 ['postal','Wagon postal',14,80,'lettres',20,'Des enveloppes s\'échappent au vent.',2],
 ['tombereau','Tombereau',12,60,'cailloux',120,'Se vide au passage d\'une trémie.',1],
 ['tremie','Trémie à grain',13,70,'grain',100,'Sème des graines sur la voie.',2],
 ['citerne','Citerne ventrue',13,90,'eau',90,'Le liquide balance d\'avant en arrière.',1],
 ['citerne-lait','Citerne à lait',13,90,'lait',90,'Éclabousse blanc au choc.',3],
 ['plat','Wagon plat',14,50,'au choix',0,'On y pose tout ce qu\'on veut.',1],
 ['grumes','Porte-grumes',15,80,'troncs',130,'Les troncs roulent au déraillement.',2],
 ['porte-conteneurs','Porte-boîtes',15,70,'boîtes d\'allumettes',60,'Empile trois boîtes, tangue avec style.',2],
 ['couvert','Wagon couvert',13,75,'caisses',80,'La porte coulisse au passage.',1],
 ['animaux','Bétaillère gentille',14,90,'moutons',60,'Les moutons bêlent en gare.',2],
 ['girafe','Wagon à girafe',14,85,'girafe',80,'Baisse la tête aux tunnels. Parfois.',2],
 ['piano','Wagon-piano',14,80,'piano',160,'Joue un accord à chaque joint.',3],
 ['bonbons','Wagon à bonbons',12,60,'bonbons',50,'Pluie sucrée à la moindre secousse.',1],
 ['glaces','Wagon frigorifique',13,100,'glaces',50,'Gèle la voie derrière lui.',3],
 ['pain','Wagon à pain',12,55,'miches',30,'Les souris embarquent.',2],
 ['fromage','Wagon à fromage',12,55,'meules',70,'Sent fort ; les gens se bouchent le nez.',3],
 ['courrier-pigeon','Volière',13,60,'pigeons',10,'Les pigeons s\'envolent aux sifflets.',3],
 ['bibliotheque','Wagon-livres',14,100,'livres',100,'Pages qui volent.',3],
 ['salon','Wagon-salon',16,120,'fauteuils',40,'Lampes chaudes, très stable.',2],
 ['fanfare','Wagon-fanfare',14,80,'musiciens',30,'Joue tant qu\'il roule.',2],
 ['piscine','Wagon-piscine',14,80,'eau et nageurs',110,'Plouf à chaque virage.',2],
 ['jardin','Wagon-jardin',14,90,'fleurs',50,'Laisse des pétales, attire les abeilles.',3],
 ['lit-chat','Panier à chat',11,30,'coussin',5,'Le chat y monte s\'il est content.',1],
 ['cercle-lampe','Wagon-lanterne',11,40,'lanternes',10,'Éclaire les tunnels en entier.',2],
 ['lunette','Wagon-observatoire',14,95,'télescope',40,'Pointe la lune la nuit.',3],
 ['ballon','Wagon à montgolfière',12,40,'ballon',-20,'Allège le train ; manque de décoller.',2],
 ['canon-fete','Wagon-confettis',12,50,'confettis',10,'Tire un bouquet à l\'arrivée.',2],
 ['grue-mobile','Wagon-grue',15,130,'grue',30,'Ramasse les wagons couchés.',3],
 ['chasse-neige','Chasse-neige poussé',12,110,'lame',0,'Projette la neige en gerbes.',2],
 ['queue','Fourgon de queue',11,55,'lanterne rouge',5,'La cheffe de train fait coucou.',1],
 ['boite','Boîte à chaussures roulante',13,30,'au choix',0,'Vide, légère, rebondit.',1],
 ['tasse','Tasse-wagonnet',11,35,'sucres',15,'Tourne sur elle-même.',2],
 ['wagonnet','Wagonnet à manivelle',10,30,'deux figurines',20,'Se pousse à la main, avance par à-coups.',2],
 ['dragon','Wagon-dragon en papier',15,35,'rien',0,'Ondule, fait des flammes en papier.',3],
 ['cinema','Wagon-cinéma',16,110,'écran',40,'Projette sur le mur la nuit.',3]
];
C.wagons = W.map(function (r) { return { id:r[0], nom:r[1], longueur:r[2], masse:r[3], charge:r[4], masseCharge:r[5], comportement:r[6], priorite:r[7], rare:false }; });

/* 20 raretés : où les trouver dans le grenier, ou quel défi (C.defis) les donne. */
function rare(id, genre, nom, ou, source, effet) { return { id:id, genre:genre, nom:nom, ou:ou, source:source, effet:effet, rare:true }; }
C.raretes = [
 rare('escargot','loco','L\'Escargot blindé','dans la boîte rouillée au fond de l\'assiette-lac (pêcheur)','cache','Lent, colle aux rails, ne tombe jamais, même au plafond.'),
 rare('grille-pain','loco','Le Grille-pain express','d01','defi','Saute des tartines en montant les côtes.'),
 rare('sous-marin','loco','Le Sous-marin à roues','dans la valise du milieu, derrière un pull','cache','Roule sous l\'eau des lacs, hublots allumés.'),
 rare('fer-repasser','loco','Le Fer à repasser','d03','defi','Défripe le tapis en passant (aplatit le relief).'),
 rare('aspirateur','loco','L\'Aspirateur-balai','sous le lit, derrière les moutons de poussière','cache','Avale les petits objets et les recrache en gare.'),
 rare('dragon-loco','loco','La Locomotive-dragon','d07','defi','Fumée colorée, éternue des étincelles.'),
 rare('pantoufle','loco','La Pantoufle','derrière le fauteuil, quand le chat dort','cache','Silencieuse, le chat la suit partout.'),
 rare('horloge-loco','loco','La Comtoise roulante','d09','defi','Sonne l\'heure en roulant ; les cartes « heure » se calent sur elle.'),
 rare('ovni','loco','La Soucoupe sur rails','dans le carton « ne pas ouvrir » (après 3 ouvertures)','cache','Vole au-dessus des trous de la voie.'),
 rare('boite-conserve','loco','La Boîte de conserve','d11','defi','Fait un vacarme ; les pigeons fuient.'),
 rare('parapluie','wagon','Wagon-parapluie','sur la poutre du haut, avec la grue','cache','Freine les chutes : un wagon qui tombe plane.'),
 rare('lune-w','wagon','Wagon à croissant de lune','d13','defi','Met la nuit partout où il passe.'),
 rare('aquarium','wagon','Wagon-aquarium','dans le bateau en bouteille, au coucher du soleil','cache','Un poisson regarde par la vitre.'),
 rare('gramophone-w','wagon','Wagon-gramophone','d14','defi','Sa mélodie suit le rythme du train.'),
 rare('gelee-w','wagon','Wagon-gelée','derrière le mur de cartons (après un PAF)','cache','Tremblote, amortit les chocs derrière lui.'),
 rare('fusee-w','wagon','Wagon-fusée d\'appoint','d16','defi','Une poussée sur demande, une seule à la fois.'),
 rare('mille-fenetres','wagon','Wagon aux mille fenêtres','dans le tiroir de la commode (à tirer doucement)','cache','Fait défiler le paysage à l\'envers.'),
 rare('pinceau','wagon','Wagon-pinceau','d17','defi','Repeint l\'herbe de la couleur choisie en roulant.'),
 rare('nuage-w','wagon','Wagon-nuage','à la fenêtre, quand il neige','cache','Flotte ; neige sur la voie derrière.'),
 rare('couronne','wagon','Wagon royal','d20','defi','Toutes les gares jouent la fanfare.')
];

/* 4. RÉSEAU D'OUVERTURE — table 240 × 130, repère du centre du plateau :
   x −120…120 (droite), z −65…65 (vers le spectateur), y au-dessus du plateau.
   Ordre : `reliefAvant` (le plateau que la voie GRIMPE), puis les voies (traits passés à GR.voies.tracer, dernier point = premier),
   puis `relief` (montagne percée, gorge, rivière, buttes), puis objets et trains. `style` d'une voie = style de ses ponts.
   Au fond la grande gare sur sa butte, à droite la place du village et son tortillard, à gauche le plateau, la montagne,
   le viaduc et le coin calme ; les `hab-…` sont les petites scènes à découvrir. */
C.ouverture = {
 reliefAvant: [
  { genre:'monter', trait:[[-104,16],[-102,-20]], rayon:40, force:0.6, note:'le plateau de gauche : la voie y grimpe' },
  { genre:'monter', trait:[[-78,-44],[-56,-44]], rayon:24, force:0.5, note:'la culée du viaduc' }
 ],
 voies: [
  { id:'grand-tour', pts:[[-98,2],[-94,-24],[-78,-40],[-55,-43],[-30,-41],[8,-40],[40,-42],[70,-44],[94,-36],[104,-14],[104,14],[92,38],[64,47],[30,48],[0,46],[-30,48],[-62,47],[-88,38],[-98,20],[-98,2]] },
  { id:'tortillard', style:'regle', pts:[[28,-2],[36,-21],[58,-28],[80,-21],[88,-2],[80,17],[58,24],[36,17],[28,-2]] }
 ],
 relief: [
  { genre:'herbe', trait:[[-110,-40],[110,-40],[110,0],[-110,0],[-110,40],[110,40]], rayon:45, force:1 },
  { genre:'monter', trait:[[-92,-55],[-80,-58]], rayon:30, force:1, note:'la montagne du fond' },
  { genre:'monter', trait:[[-108,-38]], rayon:22, force:0.9 },
  { genre:'riviere', trait:[[-50,-65],[-48,-48],[-52,-30],[-40,-12],[-30,8],[-36,28],[-30,48],[-32,65]], rayon:6, force:1, note:'coule vers +z, sous le viaduc puis sous l arche' },
  { genre:'creuser', trait:[[-50,-50],[-50,-36]], rayon:11, force:1, note:'la gorge du viaduc' },
  { genre:'monter', trait:[[-96,-30],[-101,-10]], rayon:19, force:0.95, note:'la voie passe sous la montagne' },
  { genre:'monter', trait:[[-4,-48],[24,-48]], rayon:22, force:0.25, note:'la butte de la grande gare' },
  { genre:'lac', trait:[[-58,16]], rayon:6, force:0.6 },
  { genre:'creuser', trait:[[38,13],[44,29]], rayon:8, force:1, note:'le ruisseau sous la règle, devant le village' },
  { genre:'lac', trait:[[41,21]], rayon:8, force:0.6 },
  { genre:'creuser', trait:[[-99,30],[-99,6]], rayon:10, force:0.8, note:'la tranchée avant le tunnel' },
  { genre:'paves', trait:[[48,0],[68,0]], rayon:15, force:1 },
  { genre:'paves', trait:[[58,0],[58,12]], rayon:9, force:1 },
  { genre:'champ', trait:[[-78,-4],[-62,-4]], rayon:12, force:1 }
 ],
 objets: [
  /* la grande gare sur sa butte, au fond : de l'air, un quai, un parvis */
  ['grande-gare',10,-55,0], ['gare',10,-41,0], ['crayon-poteau',-16,-52,0], ['chateau-eau',42,-55,0],
  ['palissade',62,-57,0], ['palissade',84,-52,-0.35],
  /* le village : une petite place ouverte vers nous */
  ['clocher',58,-13,0], ['maison',43,-9,0.55], ['boulangerie',73,-8,-0.5], 
  ['fleurs',60,0,0], ['dormeur',71,8,-0.6], ['voyageurs',52,8,0.3], ['maire',62,8,0], ['hab-mariee',55,-3,0], ['confettis',53,-4,0],
  /* le bord droit */
  ['tunnel-botte',99.75,21.5,-1.93], ['passage',104,-14,1.5708], ['hab-chien-imper',96,-13,0],
  ['vache',83,30,2.4], ['hab-contrebassiste',88,29,0], ['photographe',80,35,0.2],
  /* devant : bas et dégagé */
  ['xylo-do',57,24,0.03], ['xylo-mi',64,23,-0.13], ['xylo-sol',70,21,-0.3], ['assiette-lac',-2,22,0], ['pecheur',17,24,-1.6],
  ['hab-dame-valises',34,-33,0], ['hab-fantome',-12,-48,0],
  /* le coin calme : mare, botte des souris, blé */
  ['champ-ble',-70,-4,0], ['botte',-74,22,0.6], ['hab-souris-diplomate',-66,29,0], ['mare',-52,30,0], ['hab-scaphandrier',-58,16,0],
  ['enfants',-70,8,0], ['moulin-eau',-24,-12,0],
  /* la montagne et la nature */
  ['hab-astronome',-84,-56,0], ['hab-alpiniste',-97,-48,0],
  ['sapin',-106,-56,0], ['sapin',-72,-58,0], ['sapin',-78,-24,0], ['sapin',-70,-28,0], ['sapin',-66,-57,0], ['sapin',-80,-14,0],
  ['arbre-eponge',-20,-28,0], ['arbre-eponge',24,-26,0], ['arbre-eponge',94,-52,0], ['saule',-20,6,0], ['pommier',-84,6,0],
  ['buisson',14,-24,0], ['arbre-eponge',108,44,0], ['sapin',112,36,0]
 ],
 trains: [
  { voie:'grand-tour', loco:'pipelette', wagons:['voyageurs','voyageurs','bonbons','queue'], s:0, consigne:0.55, conduite:'auto' },
  { voie:'tortillard', loco:'tortillard', wagons:['tasse','lit-chat'], s:0, consigne:0.4, conduite:'auto' }
 ],
 cartes: ['bonsoir'],
 secrets: [
  { id:'boite-rouillee', x:-2, z:22, comment:'le pêcheur la remonte du lac-assiette après trois tours du grand tour', donne:'escargot' },
  { id:'dragon-qui-dort', x:-90, z:-55, comment:'toucher le sommet : un souffle de fumée rose, puis un bâillement', donne:null },
  { id:'gamme', comment:'les trois lames DO MI SOL sur le tortillard jouent quand il passe', donne:null }
 ]
};

/* 5. DÉFIS — plateau (support et dimensions utiles), but mesurable, trois solutions au moins,
   étoiles : [1re = but atteint, 2e, 3e], recompense = id de rareté ou null. */
function d(id, nom, plateau, but, solutions, etoiles, recompense) { return { id:id, nom:nom, plateau:plateau, but:but, solutions:solutions, etoiles:etoiles, recompense:recompense||null }; }
C.defis = [
 d('d01','Le petit-déjeuner','table, une gare et une boulangerie','Apporte 3 wagons de pain à la gare.',['Une boucle entre les deux','Un aller-retour avec rebroussement','Deux trains à tour de rôle et un aiguillage'],['but','en 90 s','sans aucune carte'],'grille-pain'),
 d('d02','La rivière boudeuse','table coupée par une rivière','Fais passer un train de l\'autre côté.',['Pont en arche','Tremplin avec élan','Tunnel sous l\'eau avec relief creusé'],['but','avec un seul pont','sans pont'],null),
 d('d03','Le tapis froissé','tapis très bosselé','Traverse sans caler.',['Lisser le relief au doigt','Roues dentées et crémaillère','Prendre de l\'élan et plusieurs petites rampes'],['but','avec un train lourd','sans toucher au relief'],'fer-repasser'),
 d('d04','Sous le lit','sol, sous le lit, une seule sortie','Sors le train de sous le lit et ramène-le.',['Grande boucle','Plaque tournante','Demi-tour par rebroussement'],['but','à pleine vitesse','de nuit, sans phare de gare'],null),
 d('d05','Monte là-haut','malle, valises en escalier, commode','Amène le train sur la commode.',['Hélice','Ascenseur à trains','Une rampe qui serpente sur les valises'],['but','sans ascenseur','en moins de 3 min de construction'],null),
 d('d06','La file des canards','table avec une mare et des canards','Un tour complet sans jamais arrêter les canards.',['Passage au-dessus sur arche','Tunnel sous la mare','Sémaphore réglé sur une pédale'],['but','avec une carte','avec deux trains'],null),
 d('d07','Le saut de la malle','malle vers lit, un vide','Saute sur le matelas avec la loco entière.',['Tremplin et rail à élan','Canon à locomotives','Catapulte à ressort et wagon-ballon'],['but','avec 3 wagons','atterrir sur les roues'],'dragon-loco'),
 d('d08','La boucle parfaite','table, une boucle imposée','Passe la boucle sans tomber.',['Rail à élan juste avant','Loco à crémaillère','Longue descente du haut d\'un livre'],['but','avec 4 wagons','sans rail à élan'],null),
 d('d09','Tic-tac','table, 2 trains, horloge','Les deux trains arrivent en gare en même temps.',['Régler les vitesses','Ajouter un détour à l\'un','Un minuteur qui retient l\'un'],['but','à 1 s près','à 0,3 s près'],'horloge-loco'),
 d('d10','La grande livraison','sol : scierie, mine et usine','Livre du bois, des cailloux et des biscuits.',['Un train qui fait tout','Trois trains et un triage','Des wagons décrochés au passage'],['but','en 2 min','sans jamais s\'arrêter'],null),
 d('d11','Le concert','table vide, lames','Joue les 5 notes de la mélodie dans l\'ordre.',['Lames alignées sur une boucle','Des aiguillages qui ne jouent qu\'au bon tour','Deux trains qui se répondent'],['but','avec le bon rythme','avec une seule loco et au plus 6 lames'],'boite-conserve'),
 d('d12','Zéro collision','table, 4 trains, un croisement','Ils roulent deux minutes sans se toucher (mode N\'importe quoi).',['Sémaphores','Passage au-dessus','Vitesses réglées en décalé'],['but','avec 6 trains','sans aucun sémaphore'],null),
 d('d13','Jusqu\'à la lucarne','sol, bibliothèque, poutres','Fais monter un train jusqu\'au rebord de la fenêtre.',['Hélices successives','Voie pendue sous la poutre','Téléphérique pour le dernier wagon'],['but','avec des wagons chargés','avec un seul étage de ponts'],'lune-w'),
 d('d14','La fête du village','table, un village, fanfare','Fais jouer fanfare, cloche et paillettes en un seul passage.',['Trois pédales alignées','Une ficelle-relais en chaîne','Un compteur à 3 passages'],['but','dans le bon ordre','d\'un seul passage de pédale'],'gramophone-w'),
 d('d15','Le déraillement volontaire','table, une tour de tasses','Fais tomber la tour (mode N\'importe quoi).',['Courbe prise trop vite','Wagons lâchés sur une bosse','Canon à côté'],['but','avec un seul wagon','avec la grue qui remet tout'],null),
 d('d16','La course','table, deux voies parallèles','Arrive premier avec ta loco assemblée.',['Grandes roues et profil','Fusée et frein juste avant la courbe','Léger et une trajectoire plus courte'],['but','avec 0,5 s d\'avance','contre la Rafale'],'fusee-w'),
 d('d17','Le peintre','sol blanc, zones à colorier','Passe par les trois zones dans l\'ordre.',['Une voie qui les traverse','Aiguillages et compteur','Trois boucles reliées'],['but','sans repasser deux fois','avec le moins de voie'],'pinceau'),
 d('d18','Le sommeil du chat','table, chat endormi au milieu','Livre tout sans le réveiller.',['Faire le tour large','Roues de gomme et pas de sifflet','Tunnel sous le coussin'],['but','au plus vite','avec une grosse loco'],null),
 d('d19','Le grand poids','tapis avec une côte','Monte 10 wagons pleins.',['Grosse Berthe et petites roues','Deux locos attelées','Roues dentées et crémaillère'],['but','sans patinage','avec une seule loco'],null),
 d('d20','La Compagnie','tout le grenier','Dix habitants contents à la fois et trois trains qui tournent 5 minutes.',['Un grand tour unique','Des lignes courtes et une correspondance','Un triage et des horaires'],['but','avec 20 habitants','avec 4 étages'],'couronne')
];

if (typeof module !== 'undefined' && module.exports) module.exports = GR;
})(typeof globalThis !== 'undefined' ? globalThis : this);
