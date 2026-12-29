// Abysses — interface : gestes sur le hublot (briques pilotage/suivi.js), icônes (paths, icon), boutons et dock, panneaux
// (panel, map, atlas, detail, pilot, guide), dans les feuilles des menus communs, pilotage (piloter, pads, brique pilotage/manettes.js), photo, clavier, HUD (hud), veille d'écran (awake).
// Dépend de : tous les fichiers précédents ; abysses-images-vignettes.js (IMAGES_VIGNETTES) ; pilotage/manettes.js et suivi.js ; le gabarit <template id="legal"> de la page.
'use strict';

function tap(x,y){
  if(SUB.aim){SUB.aim=false;toast('Visée centrée');return}if(single&&!pick(x,y)){resume();return}const h=pick(x,y);
  if(h){if(rail){stimulate(h);return}if(cam.follow===h)cam.distGoal=cam.distGoal>h.minD*1.35?h.minD*1.12:h.viewD;else follow(h);haptic(8);}
  else if(cam.follow)release();
  else touchWater(x,y,true);
}
// Les gestes du hublot viennent de la brique pilotage/suivi.js ; ici seulement ce qu'ils font dans Abysses.
const gestes=SUIVI.gestes(canvas,{
  toucher:tap,
  appui(x,y){const h=pick(x,y);if(h){stimulate(h);haptic(18);MENU.reussir(site.dream?'songes':'l'+site.i);}else touchWater(x,y,true)},
  glisser(dx,dy,p){
    const k=0.0045/cam.zoom;
    if(site.dream&&time-(SUB.lastSpark||0)>.11&&!cam.follow&&!SUB.aim){SUB.lastSpark=time;touchWater(p.x,p.y,false)}
    if(SUB.aim){SUB.panX=clamp(SUB.panX-dx*k*1.4,-0.85,0.85);SUB.panY=clamp(SUB.panY-dy*k*1.4,-0.55,0.55);}
    else if(cam.follow){cam.yaw-=dx*k*1.4;cam.pitch=clamp(cam.pitch+dy*k*1.4,-1.3,1.3);}
    else if(!rail){cam.offYaw-=dx*k;cam.offPitch=clamp(cam.offPitch+dy*k,-0.9,0.9);cam.offT=time;}
  },
  debutPincer:()=>({dist:cam.distGoal,z:cam.zoomGoal}),
  pincer(r,p){if(cam.follow)cam.distGoal=clamp(p.depart.dist*r,cam.follow.minD,cam.follow.maxD);else cam.zoomGoal=clamp(p.depart.z/r,1,2.4)},
  molette(r){if(cam.follow)cam.distGoal=clamp(cam.distGoal*r,cam.follow.minD,cam.follow.maxD);else cam.zoomGoal=clamp(cam.zoomGoal/r,1,2.4)}
});

const paths={
 play:'M7 4v16l13-8z',right:'M9 5l7 7-7 7',close:'M5 5l14 14m0-14L5 19',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15M15 6v15',
 atlas:'M3 11a9 8 0 1 1 18 0Q12 15 3 11zM6 13q3 2 1 4t1 4m3-8q3 1 1 4t1 4m3-8q3 2 1 4t1 4M8 10q0-5 4-7m4 7q0-5-4-7',
 dream:'M12 2q.7 9 8 10-7 .8-8 10-1-9-8-10 7-1 8-10zM19 2v5m-2.5-2.5h5M5 17v4m-2-2h4',
 lamp:'M4 7q-4 5 0 10h6V7zM13 8l8-3M13 12h9M13 16l8 3',
 pilot:'M9 21L3 6q-1-3 2-3l14 8-7 2-3 8zM13 16l3 4m0-6 5 3',
 eye:'M2 12Q12-3 22 12 12 27 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 aim:'M2 12h6m8 0h6M12 2v6m0 8v6M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',back:'M20 12H4m7-7-7 7 7 7',
 show:'M4 20V9m5 11V4m5 16v-9m5 9V7M2 20h20',photo:'M3 8h4l2-3h6l2 3h4v12H3zM16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 route:'M5 19a2 2 0 1 1 0-4 2 2 0 1 1 0 4M19 9a2 2 0 1 1 0-4 2 2 0 1 1 0 4M7 17q5 0 5-5t5-5'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
let toastTimer;
function toast(t){$('toast').textContent=t;$('toast').className='visible';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',2550)}
function toggleSound(){sndToggle();if(AC){master.gain.setTargetAtTime(sndOn&&!paused?vol:0,AC.currentTime,.32);scheduleMusic=0;}toast(sndOn?'Hydrophone activé':'Silence')}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast('Plein écran indisponible ici. Essaie dans Chrome.')}
}
function display(n){mode=n%3;pads();$('hud').className=['','dim','off'][mode];if(mode===2)$('toast').className='';if(mode===1)toast('Éclairage réduit · « Vue » dégage le hublot')}
function touchUI(){if(mode===1){$('hud').className='';clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(mode===1)$('hud').className='dim'},4800)}}
function syncPlay(){if(AC)master.gain.setTargetAtTime(paused||!sndOn?0:vol,AC.currentTime,.32)}
function togglePause(){paused=!paused;syncPlay();pads();hud(true)}
function setPower(v){lampU=v;if(v>.02)mutedLamp=v;illumManual=true;dir.lampAuto=1;if($('power')){$('power').value=v*100;$('powerVal').textContent=Math.round(100*v)+' %'}}
function toggleLamp(){setPower(lampU&&dir.lampAuto>.15?0:mutedLamp);toast(lampU?'Phares à '+Math.round(lampU*100)+' %':'Phares éteints')}
function next(delta){
 if(single){let n=catalog.indexOf(cast[0].data),id=catalog[(n+delta+catalog.length)%catalog.length].id;queueSite(pickSite(id),0,id)}
 else if(rail)board(wrap(leg+delta,route.length));else queueSite(wrap(site.i+delta,8))
}
// Les commandes sont dans les menus communs (ab-menu.js). Ici : ce qu'elles font.
function songe(){holdSite=false;auto=true;speed=1;illumManual=false;lampU=1;board(Math.max(0,annexe.songe))}
function sonarPing(){sonar();$('ring').className='';void $('ring').offsetWidth;$('ring').className='pulse'}
// Se déplacer dans le temps de la traversée (haut du menu : reculer, avancer) sans repartir de zéro ni sortir de pause.
function sauter(d){
 if(!rail||single)return;
 const t=Math.max(0,routeTime+d),n=Math.floor(t/ESCALE),a=legInfo(n),garde=paused,debut=rideStart,fin=rideEnd;
 install(a.i,a.k,null,n,t-n*ESCALE);
 rideStart=Math.min(debut,n);rideEnd=Math.max(fin,rideEnd);paused=garde;syncPlay();resize();render();hud(true)
}
$('aimMark').innerHTML=icon('aim');
let panelMode='';
// Les panneaux du bord sont des feuilles des menus communs.
function panel(title,html,key){
 const M=MENU.courant;if(!M)return;
 const f=M.feuille({id:'ab-'+key,titre:title,cote:'gauche',large:key==='atlas',fermer:()=>{panelMode='';SUB.thr=0;pads()}});
 f.corps.innerHTML='<div class="ab-feuille" id="content">'+html+'</div>';
 panelMode=key;pads()
}
function closePanel(){if(panelMode&&MENU.courant)MENU.courant.fermerFeuille()}
const pad=x=>String(x).padStart(2,'0'),metres=x=>Math.round(x).toLocaleString('fr-FR')+' m',fmt=x=>pad(Math.floor(x/60))+':'+pad(Math.floor(x%60));
const portraits=IMAGES_VIGNETTES;
const rub=(k,t,x)=>'<div class="rub">'+icon(k)+'<p><b>'+t+'</b>'+x+'</p></div>';
const dureeTexte=x=>Math.floor(x/60)+' min '+pad(Math.round(x%60));
function map(){
 panel('Le voyage','<section id="chart"></section>','map');
 const content=$('chart');
 let dreams=0,route_=route.map((e,i)=>{
  let sp=sites[e.i],title=sp.dream?gardens[(e.i===9?7:0)+e.k]:sp.name,head='';
  if(i===0)head='<h2>I · Sous la surface</h2>';
  if(sp.dream&&!dreams++)head='<h2>II · Les quinze songes</h2>';
  return head+'<button class="card stop '+(rail&&wrap(leg,route.length)===i?'active':'')+'" data-leg="'+i+'" data-mn="escale:'+i+'"><canvas aria-hidden="true" width="216" height="128"></canvas><span><small>'+pad(i+1)+'　'+fmt(i*ESCALE)+'</small>'+title+'</span>'+icon('right')+'</button>'
 }).join('');
 let perso=false;try{perso=!!localStorage.getItem(CLE_ROUTE)}catch(e){}
 content.innerHTML='<button class="cta" id="ride" data-mn="traversee">'+icon('play')+(perso?'Mon voyage':'La grande traversée')+'　·　'+dureeTexte(annexe.duree)+'</button>'+(annexe.songe>=0?'<button class="row" id="fastDream" data-mn="quinze">'+icon('dream')+'Les quinze songes　·　'+Math.round((route.length-annexe.songe)*ESCALE/60)+' min</button>':'')+'<button class="row" id="mine" data-mn="composer">'+icon('route')+'Composer mon voyage</button>'+(perso?'<button class="row" id="origin" data-mn="origine">'+icon('back')+'Revenir à la traversée d’origine</button>':'')+'<p>Le bathyscaphe suit son chemin. Tu peux aussi embarquer à l’une des '+route.length+' escales ci-dessous.</p>'+route_;
 $('ride').onclick=()=>board();if($('fastDream'))$('fastDream').onclick=songe;
 if($('origin'))$('origin').onclick=()=>{routeOrigine();board();toast('Traversée d’origine')};
 $('mine').onclick=()=>monVoyage();
 for(let a of content.querySelectorAll('[data-leg]')){
  let i=+a.dataset.leg,[key,cell]=sets[route[i].s],pic=pictures[key],ctx=a.querySelector('canvas').getContext('2d');
  let [x,y,w,h]=cellUV(cell);
  ctx.drawImage(pic,x*pic.width,y*pic.height,w*pic.width,h*pic.height,0,0,216,128);
  a.onclick=()=>board(i)
 }
}
const clean=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let filter='Tout',query='';
function atlas(){
 panel('Atlas du vivant','<input id="find" type="search" aria-label="Rechercher une espèce" placeholder="Nom français ou scientifique"><div id="groups" class="tabs"></div><small id="abCompte"></small><div id="results"></div>','atlas');
 $('find').value=query;
 function list(){
  const arr=catalog.filter(x=>(filter==='Tout'||filter===x.group||filter===x.doc||filter==='Au hublot'&&cast.some(a=>a.draw&&a.data===x))&&clean(x.fr+' '+x.latin).includes(clean(query)));
  $('abCompte').textContent=arr.length+' / '+catalog.length+' fiches';
  $('results').innerHTML=arr.map(x=>'<button class="row" data-id="'+x.id+'" data-mn="espece:'+x.id+'"><img loading="lazy" src="'+portraits[x.id]+'" alt=""><span>'+x.fr+'<small>'+x.latin+'</small></span></button>').join('')||'<p>Aucune rencontre avec ces critères.</p>';
  document.querySelectorAll('[data-id]').forEach(e=>e.onclick=()=>detail(byId[e.dataset.id]));
 }
 for(let f of ['Tout','Au hublot',...FAUNE.groupes.filter(g=>catalog.some(x=>x.group===g)),bio]){
  let b=document.createElement('button');b.type='button';b.dataset.mn='groupe:'+f;b.textContent=f;b.className=f===filter?'on':'';b.onclick=()=>{filter=f;$('groups').querySelector('.on').className='';b.className='on';list()};$('groups').append(b)
 }
 $('find').oninput=e=>{query=e.target.value;list()};list()
}
function detail(sp){
 panel(sp.fr,'<img alt="" data-fiche="'+sp.fr+'" id="plate" src="'+portraits[sp.id]+'"><small>'+sp.group+'</small><h2>'+sp.latin+'</h2><p><em>'+sp.doc+'</em>'+(sp.d&&!sp.fiction?' · '+sp.d[0]+' à '+metres(sp.d[1]):'')+'</p><p>'+sp.note+'</p><p>'+(sp.fiction?'Cette forme de vie a été inventée pour les jardins du songe.':sp.doc===interpret?'La réponse lumineuse de cette espèce est une hypothèse artistique.':sp.doc===reflect?'Cette simulation lui prête uniquement la lumière des phares.':'Le rythme et les couleurs des émissions sont interprétés.')+'</p><button class="cta" id="watch" data-mn="observer">'+icon('eye')+'Observer en 3D</button><button class="row" id="return" data-mn="retour-fiches">'+icon('back')+'Toutes les fiches</button><button class="row" id="resume" data-mn="reprendre-plongee">'+icon('play')+'Reprendre la plongée</button>','detail');
 $('watch').onclick=()=>queueSite(pickSite(sp.id),0,sp.id);$('return').onclick=atlas;$('resume').onclick=resume;
}
function slider(id,label,n,min,max,unit=' %'){return '<label for="'+id+'">'+label+'<small id="'+id+'Val">'+Math.round(n)+unit+'</small></label><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" value="'+Math.round(n)+'">'}
function range(id,fn,unit=' %'){$(id).oninput=e=>{$(id+'Val').textContent=e.target.value+unit;fn(+e.target.value)}}
function resume(){
 if(single){recall=bookmark;let b=bookmark||{i:0,k:0,rail:false};install(b.i,b.k,null,b.rail?Math.floor(b.t/64):-1,b.rail?b.t%64:0);if(b.rail){rideStart=b.start;rideEnd=b.end}return}
 release();closePanel();paused=false;syncPlay();cam.zoomGoal=1;pads()
}
// « Piloter » n'a qu'un sens : prendre les commandes (plongée libre) ; le même bouton les rend.
// Depuis la traversée, on plonge librement dans le lieu où l'on est ; depuis une fiche en 3D, on revient d'abord à la plongée.
const libreDe=i=>i<8?i:({8:2,9:2,10:0,11:7,12:7,13:5,14:7})[i];
function piloter(){
 if(single){resume();if(!manual)switchPilot();return}
 if(rail){install(libreDe(site.i));switchPilot();return}
 switchPilot()
}
function switchPilot(){
 if(cam.follow)release();
 if(!manual){heading=Math.atan2(cam.F[0],-cam.F[2]);cam.offYaw=0}
 manual=!manual;paused=false;holdSite=false;syncPlay();resetInput();pads();hud(true);
 toast(manual?'Gauche · propulsion et dérive　 Droite · cap et profondeur':'Navigation automatique')
}
function resetInput(){
 keys.clear();SUB.thr=0;
 for(let a of stick)a.fill(0);
 for(let e of document.querySelectorAll('.pad')){e.pid=null;e.firstChild.style.transform=''}
}
function pads(){
 let active=manual&&!rail&&!single&&!cam.follow&&!paused&&!panelMode&&mode!==2;
 if(!active)resetInput();
 document.body.classList.toggle('steer',active);
}
// Les deux manettes au pouce viennent de la brique pilotage/manettes.js. Elles remplissent `stick` (lu par camUpdate) et `keys`.
const manettes=MANETTES.creer({hote:$('hud'),manettes:[{id:'pad0',etiquette:'Dérive · Gaz'},{id:'pad1',etiquette:'Cap · Prof.'}],
 sortie:stick,touches:keys,classe:'pad',style:false});
function focused(a){
 let sp=(a||nearby)?.data;
 $('eyebrow').textContent=single?'Fiche   /   '+sp.group:a?'Suivi en cours':site.dream?'Songe   /   '+pad(stamp()+1)+' sur 15':rail?'Traversée   /   '+pad(wrap(leg,route.length)+1)+' sur '+route.length:'Exploration   /   '+pad(site.i+1);
 $('siteName').textContent=a?sp.fr:site.dream?gardens[stamp()]:site.name;
 $('identity').textContent=sp?sp.latin:'';
 pads()
}
function pilot(){
 panel('Poste de bord','<small id="sensors"></small><br><small id="fps"></small>'+slider('power','Intensité des phares',lampU*100,0,100)+'<div class="duo"><button class="cta" id="aim" data-mn="orienter">'+icon('aim')+(SUB.aim?'Libérer la visée':'Orienter les phares')+'</button><button class="row" id="center" data-mn="centrer">Recentrer</button></div><p>En visée libre, glisse sur le hublot pour déplacer la lumière. Touche l’eau pour recentrer le faisceau.</p><label>Éclairage de la visite automatique<input id="autoLight" data-mn="eclairage" type="checkbox" '+(!illumManual?'checked':'')+'></label><label>Maintenir la position (plongée libre)<input id="hold" data-mn="maintenir" type="checkbox" '+(holdSite?'checked':'')+(!manual&&!rail&&!single?'':' disabled')+'></label><h2>Aux commandes</h2><p>À gauche, avance, recule ou déplace-toi de côté. À droite, change de cap, monte ou descends. Glisse sur le hublot pour regarder autour de toi.</p>','pilot');
 range('power',n=>{setPower(n/100);$('autoLight').checked=false});
 $('hold').onchange=e=>holdSite=e.target.checked;
 $('autoLight').onchange=e=>{illumManual=!e.target.checked;if(!illumManual){lampU=1;$('power').value=100;$('powerVal').textContent='100 %'}};
 $('aim').onclick=()=>{viser();closePanel()};
 $('center').onclick=()=>{recentrer();closePanel()};hud(true)
}
function viser(){SUB.aim=!SUB.aim;if(SUB.aim&&lampEff<.12)setPower(1);toast(SUB.aim?'Glisse sur le hublot pour viser':'Visée centrée')}
function recentrer(){SUB.aim=false;SUB.panX=SUB.panY=cam.offYaw=cam.offPitch=0;cam.zoomGoal=1;if(cam.follow)cam.distGoal=cam.follow.guide}
// La photo du hublot, sans les instruments : une image du dernier tableau dessiné, enregistrée sous un nom daté.
function photographier(){
 try{
  render();
  canvas.toBlob(b=>{
   if(!b){toast('Impossible de créer l’image');return}
   const d=new Date(),z=n=>String(n).padStart(2,'0');
   SOCLE.exporter(b,'voyages-abysses-'+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'-'+z(d.getHours())+'h'+z(d.getMinutes())+'.png','image/png',{message:false}).then(ok=>{if(ok)toast('Image enregistrée')})
  },'image/png')
 }catch(e){toast('Impossible de créer l’image')}
}
window.addEventListener('blur',resetInput);
// le retour (Android, languette de la boutique) : ferme le panneau, quitte le spectacle ou l'affichage ouvert
SOCLE.retour.ajouter(()=>{if(compo.on){monVoyage(false);return true}if(live.on){spectacle(false);return true}if(mode){display(0);return true}return false});
window.addEventListener('keydown',e=>{
 if(e.target.tagName==='INPUT'&&e.key!=='Escape')return;
 if(e.key==='Escape'){if(panelMode)closePanel();else if(live.on)spectacle(false);else if(mode)display(0);else resume();return}
 if(live.on){if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&show.regie&&show.regie.clavier(e))e.preventDefault();return}
 if(panelMode||e.ctrlKey||e.metaKey||e.altKey)return;
 let k=e.key.toLowerCase();
 if(manual&&manettes.touche(e,true)){e.preventDefault();return}
 if(!rail&&(k==='arrowup'||k==='arrowdown')){SUB.thr=k==='arrowup'?1:-1;return}
 if(e.repeat)return;
 const f={b:atlas,l:toggleLamp,s:toggleSound,i:()=>display(mode+1),f:full,c:piloter,p:photographier,n:guide,g:()=>spectacle(),' ':togglePause,arrowright:()=>next(1),arrowleft:()=>next(-1)}[k];if(f){e.preventDefault();f()}
});
window.addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());if(['ArrowUp','ArrowDown'].includes(e.key))SUB.thr=0})
function finesse(k){quality=k;rs=({auto:Math.min(DPR,1.25),eco:.62,fine:1,hd:Math.max(1.5,DPR)})[k];resize();render();hud(true)}
function reglagesOrigine(){finesse('auto');speed=lampU=scatter=1;illumManual=SUB.aim=holdSite=false;bloom=1.07;vol=.5;snowAmount=.83;if(sndOn)toggleSound();display(0)}
function guide(){
 panel('À bord de Néréide','<small>Abysses　/　Guide de plongée</small><h2>Prends le temps de regarder</h2>'+
 rub('route','La traversée','Le bathyscaphe suit son chemin, de la surface au bord de la fosse, puis à travers les quinze songes. Touche une créature pour l’éveiller.')+
 rub('map','Plan et voyage','Le plan, dans le menu du haut, mène à chaque site en plongée libre. « Voyage », dans le menu du bas, liste les escales de la traversée.')+
 rub('atlas','Fiches','Quarante fiches. Chacune s’observe en 3D, avec l’étiquette honnête de ce que l’on sait de sa lumière.')+
 rub('dream','Les jardins des songes','Seize minutes dans les jardins imaginaires, au rythme de leurs partitions.')+
 rub('lamp','Phares','Éteins-les : le plancton s’allume dans ton sillage, l’œil s’habitue, certaines espèces ne se montrent que dans le noir.')+
 rub('pilot','Piloter','Prends les commandes en plongée libre. À gauche, avance ou glisse de côté ; à droite, cap et profondeur. Touche à nouveau pour rendre les commandes.')+
 rub('eye','Vue','Atténue les instruments, ou ne laisse que le hublot. « Cockpit » les rappelle.')+
 rub('aim','Sonar et poste de bord','Le sonar envoie un ping. Le poste de bord règle l’intensité et l’orientation des phares.')+
 rub('show','Spectacle','La régie des songes : des pads pour jouer les figures, les couleurs et les phares, en direct ou à enregistrer.')+
 rub('photo','Photo','La touche P enregistre une image du hublot, sans les instruments.')+
 '<details><summary>Raccourcis clavier</summary><p>Espace : pause. Flèches gauche et droite : escale précédente ou suivante. B : atlas. L : phares. S : son. I : vue. F : plein écran. C : piloter. P : photo. N : ce guide. En pilotage libre : ZQSD ou WASD pour avancer et glisser, flèches pour le cap et la poussée, R et X pour monter et descendre.</p></details>'+
 '<p>En plongée libre, <b>touche</b> un animal pour le suivre, touche-le encore pour t’approcher, glisse pour tourner autour de lui et pince pour ajuster la distance. Touche l’eau pour le laisser repartir. <b>Garde le doigt posé</b> sur une créature pour susciter une réponse : certaines ont besoin d’obscurité ou de repos.</p><button class="cta" id="trip" data-mn="entrer-songe">Entrer dans le songe</button>'+'<h2>Notes du naturaliste</h2><p>La plongée rassemble plusieurs océans et agrandit les plus petites espèces. Les profondeurs sont indicatives. Les mesures de bord, les trajets et les rencontres sont simulés. La plaine psychédélique et les deux derniers sites relèvent entièrement de la fiction.</p><p>Le lac de saumure, la chute de baleine, les éponges de verre et la fosse sont des tableaux composés : les phénomènes sont réels (lacs de saumure au fond du golfe du Mexique, carcasses de baleines colonisées par des bactéries et des vers, forêts d’éponges hexactinellides, fosses hadales), leurs images ne sont pas des photographies.</p><p>Les fumeurs noirs abritent ici des vers tubicoles <i>Riftia pachyptila</i> et des moules évoquant <i>Bathymodiolus thermophilus</i>. Ces colonies appartiennent au décor. À Lost City, les édifices de carbonate sont clairs. Regarde les panaches monter à contre-courant de la neige marine.</p><details><summary>Repères scientifiques</summary>MBARI · Bloody-belly comb jelly, Giant phantom jelly, Bioluminescence. NOAA Ocean Exploration · Marine snow, The Medusa, Hydrothermal vents, Lost City. E/V Nautilus · Halitrephes. Robison et al. (2003), doi 10.2307/1543231. Markova et al. (2012), FEBS Journal 279. Herring et Widder (2004), Marine Biology 146. Haddock, Moline et Case (2010), Bioluminescence in the Sea. Les effets lumineux non confirmés sont signalés dans l’atlas.</details><details><summary>Crédits</summary>Ce module est issu de duels arena.ai. Le hublot et les paysages sont des images générées sur arena.ai pour cette plongée et intégrées en WebP. Six tableaux de plus (le noir habité, la surface vue d’en dessous, le lac de saumure, la chute de baleine, les éponges de verre, la fosse) et les deux cadres du hublot en portrait sont des images générées pour cette version. Les animaux mobiles sont calculés en direct. Aux six paysages d’origine se joignent seize tableaux inédits. Une trouée propre à chaque décor détermine six plans de profondeur découpés en secteurs et animés sur le rail. Les feuillages proches sont des volumes indépendants. Les fonds de l’exploration sont maillés et texturés en temps réel. Les cachalots du lointain sont des silhouettes animées. Les sons sont synthétisés en Web Audio.<br><br>Motifs des tissus avec psrdnoise de Stefan Gustavson et Ian McEwan (MIT, github.com/stegu/psrdnoise). Filtre 1 € de Casiez, Roussel et Vogel (2012, github.com/casiez/OneEuroFilter) réimplémenté pour le toucher. Comportement des bancs inspiré de Craig Reynolds (red3d.com/cwr/boids). Chaînes de Müller et al. (2012), halo multi-échelle inspiré de Jimenez (2014), transparence prémultipliée. Typographies Space Grotesk, Cormorant Garamond et IBM Plex Mono (SIL OFL, via Fontsource).</details><details><summary>Licences MIT et SIL OFL</summary>'+$('legal').innerHTML+'</details>','help');
 $('trip').onclick=()=>{closePanel();songe()}
}
let lastHud=-1;
function hud(force=false){
 if(!force&&time-lastHud<.075)return;lastHud=time;
 let deg=((Math.atan2(cam.F[0],-cam.F[2])*180/PI+360)%360),temp=(1.74+4.8*Math.exp(-dir.depth/810)+13*Math.exp(-dir.depth/160)+.09*sin(.24*time)).toFixed(1).replace('.',',')+' °C';
 if($('fps'))$('fps').textContent=canvas.width+' × '+canvas.height+'  ·  '+(showFPS?Math.round(showFPS)+' i/s':'En mesure');
 if($('sensors'))$('sensors').textContent=site.dream?'Sondes hors domaine':temp+' · '+(34.83+.05*sin(.13*time)).toFixed(2).replace('.',',')+' ‰ · O₂ '+(3.47+sin(.07*time)).toFixed(1).replace('.',',')+' ml/l · '+(v3.len(velocity)*1.944).toFixed(1).replace('.',',')+' nd';
 if(mode===2)return;

 $('progress').style.width=100*(rail?(routeTime/64-rideStart)/(rideEnd-rideStart):wrap(-cam.P[2]+10,AIR)/AIR)+'%';
 $('depth').textContent=metres(Math.max(0,dir.depth));$('temp').textContent=site.dream?'SONGE':temp;
 let m=$('aimMark');m.style.display=SUB.aim?'block':'none';m.style.left=clamp(50-50*Math.tan(SUB.panX)/cam.tanH/cam.aspect,6,94)+'%';m.style.top=clamp(50-50*Math.tan(SUB.panY)/cam.tanH,12,79)+'%';
 const g=$('compass').getContext('2d');g.clearRect(0,0,640,96);g.font='19px Plex, monospace';g.textAlign='center';
 for(let i=Math.floor(deg)-38;i<=deg+38;i++){
  const x=320+(i-deg)*8;g.globalAlpha=Math.max(0,1-Math.pow((x-320)/310,2));g.fillStyle='#aaecf1';g.fillRect(x,8,i%10?1.4:2.4,i%10?i%5?7:13:18);
  if(i%10===0&&abs(x-320)>52)g.fillText(String((i+360)%360).padStart(3,'0'),x,53)
 }
 g.globalAlpha=1;g.fillStyle='#ffae64';g.beginPath();g.moveTo(310,0);g.lineTo(330,0);g.lineTo(320,14);g.fill();g.fillStyle='#cdffff';g.font='24px Plex, monospace';g.fillText(String(Math.round(deg)%360).padStart(3,'0')+'°',320,61);
 const r=$('radar').getContext('2d');r.clearRect(0,0,360,216);r.save();r.translate(181,108);
 r.lineWidth=2;r.strokeStyle='#398587';r.fillStyle='#77edef';r.font='20px Plex,monospace';
 for(let k=1;k<=4;k++){r.beginPath();r.arc(0,0,23*k,0,TAU);r.stroke()}
 r.beginPath();r.moveTo(-110,0);r.lineTo(110,0);r.moveTo(0,-95);r.lineTo(0,95);r.stroke();
 for(let i=0;i<28;i++){r.fillStyle='rgba(65,235,216,'+(.34-i*.012)+')';r.beginPath();r.moveTo(0,0);r.arc(0,0,92,time*.86-i*.03,time*.86-i*.03+.032);r.fill()}
 r.fillStyle='#7ed6d2';r.fillText('SNR',-157,-46);r.fillText(pad(cast.length),112,54);
 r.shadowBlur=10;r.shadowColor='#65fff6';for(const a of cast){
  const q=v3.sub(a.pos,cam.P),x=v3.dot(cam.R,q),z=v3.dot(cam.F,q);r.fillStyle=a===nearby?'#ffbf6a':'#93fffb';
  r.beginPath();r.arc(86*Math.tanh(x/6),-86*Math.tanh(z/11),a===nearby?7:5,0,TAU);r.fill()
 }r.restore()
}
document.addEventListener('visibilitychange',()=>{last=performance.now();if(AC&&sndOn)master.gain.setTargetAtTime(document.hidden||paused?0:vol,AC.currentTime,.25)});
document.addEventListener('pointerdown',touchUI,true);
