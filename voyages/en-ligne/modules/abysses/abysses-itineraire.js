// Abysses — itinéraire : DONNÉES du voyage, sans code.
// sets (trouée de chaque escale : tableau, case, centre, profil, vivacité, couleur de l'eau), tint (couleur hexadécimale → rvb), gardens (titres des quinze songes),
// songs (animaux de chaque songe), sites (les dix lieux), realRoute, score (partition des songes : pic, couleurs, baisse de lumière),
// route (l'ordre des escales du rail : une entrée = un tableau, un lieu, un plan de rencontres), legInfo, routeSet, appointments et itinerary (rendez-vous du rail).
// Dépend de : abysses-images-decors.js (IMAGES_DECORS : une escale dont le tableau manque est simplement sautée).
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
// Tableaux ajoutés au lot P1 (images générées, voir NOTES) : ils prennent les indices 22 et suivants, dans l'ordre ci-dessous ;
// setByName garde leur indice. Un tableau dont l'image n'est pas dans IMAGES_DECORS est ignoré (et son escale avec lui).
const setByName={};
for(const row of [
 ['surface',-1,.5,.3,[.74,.74,.74,.78,.74,.74,.7,.74],.8,'2599b8'],
 ['saumure',-1,.5,.3,[.62,.42,.44,.44,.62,.48,.72,.5],.25,'07283d'],
 ['baleine',-1,.5,.31,[.5,.36,.34,.4,.5,.55,.46,.46],.45,'0a2236'],
 ['eponges',-1,.45,.46,[.66,.5,.62,.44,.54,.54,.66,.62],.6,'0a2a55'],
 ['fosse',-1,.5,.45,[.55,.42,.62,.42,.55,.55,.85,.62],.35,'03090f']
])if(typeof IMAGES_DECORS!=='undefined'&&IMAGES_DECORS[row[0]]){setByName[row[0]]=sets.length;sets.push(row)}
// Le noir habité (escale 3) a son propre tableau, presque noir, constellé de lueurs vivantes.
if(typeof IMAGES_DECORS!=='undefined'&&IMAGES_DECORS.noir)sets[2]=['noir',-1,.5,.42,[.68,.52,.66,.46,.62,.6,.9,.85],.3,'031023'];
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
 ['Jardin pélagique',520,'La ronde des ombrelles',['pelagia aequorea cyanea halitrephes botrynema','cyanea pelagia stella aglanthe','aequorea botrynema geryonia solmissus','stella lampo pelagia aglanthe']],
 ['Peignes de lumière',556,'Les couleurs du mouvement',['beroe lampo solmissus','lampo beroe aglanthe']],
 ['Plaine psychédélique',764,'Les vagues de prisme',['ruban dream-astere aile dream-spirale crossota','givre fleur dream-voile graines dream-lampion']],
 ['Le noir habité',932,'Les phares s’éteignent',['sipho atolla','atolla sipho beroe']],
 ['Les grandes profondeurs',1452,'Le ballet des couronnes',['atolla periphylla crossota','halitrephes colobonema aglanthe','periphylla atollavanhoeffeni nausithoerubra','stygiomedusa tiburonia atollaparva','deepstaria solmissus paraphyllina','tiburonia periphyllopsis crossota','atollavanhoeffeni atollaparva paraphyllina','periphyllopsis nausithoerubra geryonia']],
 ['Lost City',860,'Les tours de carbonate',['solmissus lampo botrynema','geryonia beroe stella']],
 ['Les fumeurs noirs',2510,'Le peuple des cheminées',['crossota bentho periphylla','colobonema botrynema benthocodon']],
 ['Plaine abyssale',3500,'Sur les traces du vivant',['benthocodon bentho crossota','bentho deepstaria botrynema']],
 ['Jardin des songes',5800,'Les arches de verre',songs.slice(0,7)],
 ['Jardin des lanternes',3400,'La forêt qui respire',songs.slice(7)]
  ,
 // Lieux du rail seulement (pas d'exploration libre) : la descente et quatre escales ajoutées.
 ['La descente',0,'Du soleil au noir',['pelagia aequorea']],
 ['Le lac de saumure',3300,'Une rive sous la mer',['bentho benthocodon crossota']],
 ['La chute de baleine',3000,'Un festin lent',['deepstaria crossota atollaparva']],
 ['Les éponges de verre',1600,'La forêt de treillis',['halitrephes solmissus colobonema']],
 ['La fosse',8000,'Au bord du vide',['periphyllopsis crossota']]
].map(([name,depth,desc,shots],i)=>({name,depth,desc,shots,dream:i===8||i===9,rail:i>9,i}));
// Montée de la profondeur affichée pendant une escale : début et fin, en fraction de l'escale (défaut .44 à 1).
sites[10].ramp=[.03,.96];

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

// La route : l'ordre des escales du rail. Une entrée = { s : indice du tableau dans sets, i : lieu (sites), k : rencontres du lieu, rdv : [[seconde dans l'escale, espèce]] }.
// Chaque escale dure 64 s. Un rendez-vous est une espèce qui s'annonce : elle entre hors du hublot 32 s avant sa seconde et passe au plus près à l'heure dite.
// Les secondes sont celles de l'escale (0 à 64) : une valeur inférieure à 32 fait entrer l'espèce pendant l'escale précédente.
const ESCALE=64;
const planFaune={};   // rendez-vous proposés par la faune (FAUNE.escales), posés par appliquerFaune() dans abysses-voyage.js
const routeDefaut=()=>[
 {s:'surface',i:10,k:0,rdv:[[24,'pelagia'],[38,'aequorea']]},
 {s:0,i:0,k:0,rdv:[[39,'stella'],[57,'geryonia']]},
 {s:1,i:1,k:0,rdv:[[9,'aglanthe'],[23,'beroe'],[38,'lampo'],[53,'solmissus']]},
 {s:2,i:3,k:0,rdv:planFaune.noir||[[8,'paraphyllina'],[25,'sipho'],[43,'periphylla'],[50,'atolla'],[58,'nausithoerubra']]},
 {s:3,i:4,k:0,rdv:[[8,'atollaparva'],[40,'tiburonia'],[56,'atollavanhoeffeni']]},
 {s:4,i:5,k:0,rdv:[[8,'periphyllopsis'],[26,'stygiomedusa'],[50,'colobonema']]},
 {s:'eponges',i:13,k:0,rdv:planFaune.eponges||[[20,'halitrephes'],[46,'solmissus']]},
 {s:5,i:6,k:0,rdv:[[9,'bentho'],[29,'crossota'],[57,'benthocodon']]},
 {s:'saumure',i:11,k:0,rdv:planFaune.saumure||[[34,'benthocodon']]},
 {s:'baleine',i:12,k:0,rdv:planFaune.baleine||[[26,'deepstaria'],[50,'atollaparva']]},
 {s:6,i:7,k:0,rdv:[[19,'deepstaria'],[46,'botrynema']]},
 {s:'fosse',i:14,k:0,rdv:planFaune.fosse||[[40,'crossota']]},
 ...Array.from({length:15},(_,n)=>({s:7+n,i:n<7?8:9,k:n<7?n:n-7,rdv:[]}))
];
// Les escales dont le tableau manque sont sautées ; s devient un indice de sets.
const resolu=e=>({...e,s:typeof e.s==='string'?setByName[e.s]:e.s});
let route=routeDefaut().map(resolu).filter(e=>e.s!==undefined);
const legInfo=n=>route[(n%route.length+route.length)%route.length];
const routeSet=n=>legInfo(n).s;
// Le premier songe de la route (Les quinze songes), le dernier lieu « réel », la durée d'un tour.
const routeAnnexe=()=>({songe:route.findIndex(e=>sites[e.i].dream),reel:route.reduce((m,e,j)=>sites[e.i].dream?m:j,0),duree:route.length*ESCALE});
// Heures de passage : [seconde de la route, espèce], recalculées quand la route change (Mon voyage).
let appointments=[],itinerary=new Map(),annexe=routeAnnexe();
function planifier(){
 annexe=routeAnnexe();appointments=[];route.forEach((e,j)=>{for(const [t,id] of e.rdv||[])appointments.push([j*ESCALE+t,id])});
 appointments.sort((a,b)=>a[0]-b[0]);
 itinerary=new Map();for(const [t,id] of appointments)if(!itinerary.has(id))itinerary.set(id,t);
}
planifier();
