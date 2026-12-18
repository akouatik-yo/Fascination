// Abysses — itinéraire : DONNÉES du voyage, sans code.
// sets (trouée de chaque escale : tableau, case, centre, profil, vivacité, couleur de l'eau), tint (couleur hexadécimale → rvb), gardens (titres des quinze songes),
// songs (animaux de chaque songe), sites (les dix lieux), realRoute, score (partition des songes : pic, couleurs, baisse de lumière),
// appointments et itinerary (rendez-vous du rail).
// Dépend de : rien.
'use strict';

// Coordonnées de chaque trouée et distance au contour en huit directions.
// Le croquis se lit dans le sens horaire à partir de la rive droite.
const sets=[
 ['reef',-1,.54,.79,[.35,.27,.25,.4,.52,1,1.3,1.2],.4,'123958'],
 ['canyon',0,.59,.56,[.59,.48,.5,.5,.46,.58,.59,.82],.47,'053453'],
 ['canyon',2,.52,.62,[.44,.35,.42,.53,.44,.44,1,.6],.12,'031023'],
 ['canyon',1,.57,.53,[.47,.53,.76,.53,.37,.38,.48,.57],.31,'07324a'],
 ['city',-1,.51,.64,[.39,.35,.32,.4,.33,.41,.92,.4],.17,'063944'],
 ['vent',-1,.57,.54,[.57,.49,.42,.49,.44,.48,1.25,1.06],.24,'0a2133'],
 ['plain',-1,.5,.32,[.67,.35,.19,.32,.53,1.21,1.26,1.22],.53,'10263a'],
 ['dream',-1,.52,.55,[.36,.34,.31,.32,.3,.63,1.08,.64],.87,'172054'],
 ['temple',3,.52,.54,[.34,.31,.39,.39,.36,.33,.42,.39],.91,'063b3b'],
 ['lace',0,.53,.49,[.26,.31,.44,.31,.27,.24,.89,.34],.95,'301653'],
 ['forest',0,.521,.53,[.26,.39,.47,.3,.27,.31,.49,.31],.93,'033043'],
 ['lace',2,.52,.49,[.31,.27,.46,.33,.27,.46,.94,.39],.61,'071f5b'],
 ['lace',1,.51,.49,[.35,.32,.34,.24,.33,.38,1,.39],.64,'023840'],
 ['forest',1,.518,.55,[.24,.31,.33,.26,.23,.27,.83,.33],1,'42153d'],
 ['lantern',-1,.525,.52,[.33,.38,.43,.45,.32,.47,.72,.47],.81,'09362f'],
 ['temple',2,.525,.59,[.28,.31,.36,.4,.32,.34,.39,.37],.67,'452036'],
 ['temple',1,.55,.57,[.305,.31,.43,.29,.26,.26,.27,.24],.28,'041c32'],
 ['temple',0,.46,.58,[.27,.32,.39,.28,.28,.4,.27,.34],.2,'062d48'],
 ['forest',3,.5,.54,[.302,.35,.49,.36,.3,.32,.7,.33],1,'022d32'],
 ['lace',3,.51,.47,[.31,.32,.42,.32,.29,.31,.8,.29],.82,'063740'],
 ['forest',2,.53,.52,[.29,.34,.35,.36,.23,.31,.47,.26],.15,'0e2551'],
 ['canyon',3,.553,.52,[.27,.24,.37,.26,.22,.28,.88,.34],.84,'004463']
];
function tint(code){return code.match(/../g).map(a=>parseInt(a,16)/255)}

const gardens=['La première floraison','Les spores voyageuses','Les ailes du courant','Une forêt s’éveille','Le bal des voiles','La marée de nacre','Les heures suspendues','La forêt d’ambre','Le cœur et les graines','L’ombre du géant','Les sept lunes','Le passage des lanternes','La danse des semeuses','Le chant du léviathan','L’aurore sous la mer'];
const songs=[
 'dream-nacrelune dream-lampion dream-astere aile dream-spirale',
 'graines dream-voile dream-spirale dream-lampion',
 'aile velum dream-lampion dream-astere',
 'fleur lumen dream-nacrelune graines',
 'velum dream-voile aile dream-lampion',
 'dream-voile dream-nacrelune dream-astere graines',
 'dream-astere fleur dream-lampion aile',
 'dream-spirale lumen graines dream-lampion',
 'cor graines velum dream-astere',
 'ombre dream-lampion dream-voile',
 'dream-spirale cor dream-nacrelune lumen',
 'dream-lampion dream-spirale fleur velum graines',
 'graines cor lumen aile',
 'ombre aile dream-astere dream-spirale',
 'fleur dream-nacrelune dream-astere aile dream-voile cor'
];
for(let [n,id] of [[1,'givre'],[2,'ruban'],[4,'ruban'],[5,'givre'],[8,'givre'],[11,'ruban'],[12,'givre'],[14,'ruban']])songs[n]=id+' '+songs[n];
const sites=[
 ['Jardin pélagique','reef',520,'La ronde des ombrelles',['pelagia aequorea cyanea halitrephes botrynema','cyanea pelagia stella aglanthe','aequorea botrynema geryonia solmissus','stella lampo pelagia aglanthe']],
 ['Peignes de lumière','reef',556,'Les couleurs du mouvement',['beroe lampo solmissus','lampo beroe aglanthe']],
 ['Plaine psychédélique','dream',764,'Les vagues de prisme',['ruban dream-astere aile dream-spirale crossota','givre fleur dream-voile graines dream-lampion']],
 ['Le noir habité','reef',932,'Les phares s’éteignent',['sipho atolla','atolla sipho beroe']],
 ['Les grandes profondeurs','reef',1452,'Le ballet des couronnes',['atolla periphylla crossota','halitrephes colobonema aglanthe','periphylla atollavanhoeffeni nausithoerubra','stygiomedusa tiburonia atollaparva','deepstaria solmissus paraphyllina','tiburonia periphyllopsis crossota','atollavanhoeffeni atollaparva paraphyllina','periphyllopsis nausithoerubra geryonia']],
 ['Lost City','city',860,'Les tours de carbonate',['solmissus lampo botrynema','geryonia beroe stella']],
 ['Les fumeurs noirs','vent',2510,'Le peuple des cheminées',['crossota bentho periphylla','colobonema botrynema benthocodon']],
 ['Plaine abyssale','plain',3500,'Sur les traces du vivant',['benthocodon bentho crossota','bentho deepstaria botrynema']],
 ['Jardin des songes','dream',5800,'Les arches de verre',songs.slice(0,7)],
 ['Jardin des lanternes','lantern',3400,'La forêt qui respire',songs.slice(7)]
].map(([name,img,depth,desc,shots],i)=>({name,img,depth,desc,shots,dream:i>=8,i}));

const realRoute=[0,1,3,4,5,6,7];

// Régie des quinze jardins. Périodes, direction des arcs, palette et lumière.
const score=[
 [7,2,18,'89d8ff','df7fff',.87], [12,3,28,'85ffe4','fff5ad',.68],
 [4,2,33,'ef9be7','ffbc69',.48], [5,4,43,'00efbc','86bfff',.56],
 [2,3,29,'2eddff','795bff',.38], [6,4,38,'fff9bd','56fbe6',.79],
 [11,3,35,'ff7849','ffcc71',.66],[3,4,24,'ffa327','8ae3b4',.51],
 [8,4,43,'ff5e8a','fcd992',.56],[2,2,32,'4d92ff','ffa951',.68],
 [7,2,34,'fec773','7ef3ff',.34],[9,5,39,'ff8c35','ffd683',.49],
 [15,6,26,'e64549','f9ba6a',.6],[3,4,38,'69dfff','dd8eff',.49],
 [12,6,46,'53ffcc','ff8796',.8]
].map(([n,k,peak,a,b,light])=>({n,k,peak,a:tint(a),b:tint(b),light}));

// Heures de passage au voisinage du bathyscaphe. Les entrées commencent
// hors du hublot, 32 secondes avant. Les autres rencontres restent libres.
const appointments=[
 [39,'stella'],[57,'geryonia'],
 [73,'aglanthe'],[87,'beroe'],[102,'lampo'],[117,'solmissus'],
 [136,'paraphyllina'],[153,'sipho'],[171,'periphylla'],[186,'nausithoerubra'],
 [200,'atollaparva'],[215,'atolla'],[232,'tiburonia'],[248,'atollavanhoeffeni'],
 [264,'periphyllopsis'],[282,'stygiomedusa'],[306,'colobonema'],
 [329,'bentho'],[349,'crossota'],[377,'benthocodon'],[403,'deepstaria'],
 [430,'botrynema']
];
const itinerary=new Map(appointments.map(([t,id])=>[id,t]));
