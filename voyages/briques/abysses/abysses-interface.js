// Abysses — interface : gestes sur le hublot (briques pilotage/suivi.js), icônes (paths, icon), boutons et dock, panneaux
// (panel, map, atlas, detail, options, guide), pilotage (piloter, pads, brique pilotage/manettes.js), photo, clavier, HUD (hud), veille d'écran (awake).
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
  appui(x,y){const h=pick(x,y);if(h){stimulate(h);haptic(18);}else touchWater(x,y,true)},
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
 sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12',mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 full:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',shrink:'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5',
 opts:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 16v-5h-1m1-3v.2',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14m0-14L5 19',play:'M7 4v16l13-8z',pause:'M8 5v14m8-14v14',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15M15 6v15',
 atlas:'M3 11a9 8 0 1 1 18 0Q12 15 3 11zM6 13q3 2 1 4t1 4m3-8q3 1 1 4t1 4m3-8q3 2 1 4t1 4M8 10q0-5 4-7m4 7q0-5-4-7',
 dream:'M12 2q.7 9 8 10-7 .8-8 10-1-9-8-10 7-1 8-10zM19 2v5m-2.5-2.5h5M5 17v4m-2-2h4',
 lamp:'M4 7q-4 5 0 10h6V7zM13 8l8-3M13 12h9M13 16l8 3',
 pilot:'M9 21L3 6q-1-3 2-3l14 8-7 2-3 8zM13 16l3 4m0-6 5 3',
 eye:'M2 12Q12-3 22 12 12 27 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 aim:'M2 12h6m8 0h6M12 2v6m0 8v6M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',back:'M20 12H4m7-7-7 7 7 7',
 show:'M4 20V9m5 11V4m5 16v-9m5 9V7M2 20h20',photo:'M3 8h4l2-3h6l2 3h4v12H3zM16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 route:'M5 19a2 2 0 1 1 0-4 2 2 0 1 1 0 4M19 9a2 2 0 1 1 0-4 2 2 0 1 1 0 4M7 17q5 0 5-5t5-5',flask:'M9 3h6M10 3v6l-5 9q-1 3 2 3h10q3 0 2-3l-5-9V3'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
function add(target,id,key,title,fn,label=''){
 const e=document.createElement('button');e.id=id;e.innerHTML=icon(key)+label;e.title=title;e.setAttribute('aria-label',title);$(target).append(e);e.onclick=fn;
}
let toastTimer;
function toast(t){$('toast').textContent=t;$('toast').className='visible';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',2550)}
function toggleSound(){sndToggle();$('bSnd').innerHTML=icon(sndOn?'sound':'mute');if(AC){master.gain.setTargetAtTime(sndOn&&!paused?vol:0,AC.currentTime,.32);scheduleMusic=0;}toast(sndOn?'Hydrophone activé':'Silence')}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast('Plein écran indisponible ici. Essaie dans Chrome.')}
}
document.addEventListener('fullscreenchange',()=>{$('full').innerHTML=icon(document.fullscreenElement?'shrink':'full')});
function display(n){mode=n%3;pads();$('hud').className=['','dim','off'][mode];if(mode===2)$('toast').className='';if(mode===1)toast('Éclairage réduit · touche à nouveau Vue pour dégager le hublot')}
function touchUI(){if(mode===1){$('hud').className='';clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(mode===1)$('hud').className='dim'},4800)}}
function syncPlay(){if(AC)master.gain.setTargetAtTime(paused||!sndOn?0:vol,AC.currentTime,.32);$('pause').innerHTML=icon(paused?'play':'pause');$('pause').title=paused?'Reprendre':'Pause';$('pause').setAttribute('aria-label',$('pause').title)}
function togglePause(){paused=!paused;syncPlay();pads();hud(true)}
function setPower(v){lampU=v;if(v>.02)mutedLamp=v;illumManual=true;dir.lampAuto=1;$('lamp').classList.toggle('on',v>0);if($('power')){$('power').value=v*100;$('powerVal').textContent=Math.round(100*v)+' %'}}
function toggleLamp(){setPower(lampU&&dir.lampAuto>.15?0:mutedLamp);toast(lampU?'Phares à '+Math.round(lampU*100)+' %':'Phares éteints')}
function next(delta){
 if(single){let n=catalog.indexOf(cast[0].data),id=catalog[(n+delta+catalog.length)%catalog.length].id;queueSite(pickSite(id),0,id)}
 else if(rail)board(wrap(leg+delta,route.length));else queueSite(wrap(site.i+delta,8))
}
add('tools','bSnd','mute','Son du bathyscaphe',toggleSound);
add('tools','bShow','show','Spectacle des songes : la régie',()=>spectacle());
add('tools','settings','opts','Réglages',options);
add('tools','help','info','Guide et crédits',guide);
if(document.documentElement.requestFullscreen)add('tools','full','full','Plein écran',full);
add('flight','prev','left','Précédent',()=>next(-1));
add('flight','pause','pause','Pause',togglePause);
add('flight','next','right','Suivant',()=>next(1));
add('dock','sites','map','Sites de plongée',map,'Sites');
add('dock','library','atlas','Atlas du vivant',()=>atlas(),'Atlas');
add('dock','dream','dream','Voyage féerique de 16 minutes',()=>{holdSite=false;auto=true;speed=1;illumManual=false;lampU=1;board(Math.max(0,annexe.songe))},'Songe');
add('dock','lamp','lamp','Allumer ou éteindre les phares',toggleLamp,'Phares');
add('dock','helm','pilot','Prendre les commandes : plongée libre',piloter,'Piloter');
add('dock','view','eye','Atténuer ou masquer le cockpit',()=>display(mode+1),'Vue');
$('explore').innerHTML=icon('pilot')+'Explorer ce site librement';$('restore').innerHTML=icon('eye');$('restore').onclick=()=>display(0);
$('brand').onclick=guide;$('identity').onclick=()=>{let a=cam.follow||cast[0];if(a)detail(a.data)};
$('siteName').onclick=map;$('explore').onclick=()=>piloter();$('sonar').onclick=()=>{sonar();$('ring').className='';void $('ring').offsetWidth;$('ring').className='pulse'};
$('sounder').onclick=pilot;$('aimMark').innerHTML=icon('aim');
let panelMode='',savedFocus=null;
function panel(title,html,key){
 if(!panelMode)savedFocus=document.activeElement;panelMode=key;pads();
 $('headingText').textContent=title;$('content').innerHTML=html;$('content').scrollTop=0;
 $('panel').className='show';$('veil').className='visible';$('hud').inert=true;$('close').focus({preventScroll:true});
}
function closePanel(){if(!panelMode)return;panelMode='';pads();$('hud').inert=false;$('panel').className=$('veil').className='';SUB.thr=0;if(savedFocus)savedFocus.focus({preventScroll:true})}
$('close').innerHTML=icon('close');$('close').onclick=$('veil').onclick=closePanel;
const pad=x=>String(x).padStart(2,'0'),metres=x=>Math.round(x).toLocaleString('fr-FR')+' m',fmt=x=>pad(Math.floor(x/60))+':'+pad(Math.floor(x%60));
const portraits=IMAGES_VIGNETTES;
let mapTab='rail';
const rub=(k,t,x)=>'<div class="rub">'+icon(k)+'<p><b>'+t+'</b>'+x+'</p></div>';
const dureeTexte=x=>Math.floor(x/60)+' min '+pad(Math.round(x%60));
function map(){
 let section=(title,body)=>'<h2>'+title+'</h2>'+body;
 let menu='<div class="tabs"><button id="lines">La traversée</button><button id="openSea">Plongée libre</button></div>';
 panel('Sites de plongée',menu+'<section id="chart"></section>','map');
 const select=name=>{
  mapTab=name;
  $('lines').className=name==='rail'?'on':'';
  $('openSea').className=name==='free'?'on':'';
  let content=$('chart');
  if(name==='rail'){
   let dreams=0,route_=route.map((e,i)=>{
    let sp=sites[e.i],title=sp.dream?gardens[(e.i===9?7:0)+e.k]:sp.name,head='';
    if(i===0)head='<h2>I · Sous la surface</h2>';
    if(sp.dream&&!dreams++)head='<h2>II · Les quinze songes</h2>';
    return head+'<button class="card stop '+(rail&&wrap(leg,route.length)===i?'active':'')+'" data-leg="'+i+'"><canvas aria-hidden="true" width="216" height="128"></canvas><span><small>'+pad(i+1)+'　'+fmt(i*ESCALE)+'</small>'+title+'</span>'+icon('right')+'</button>'
   }).join('');
   let perso=false;try{perso=!!localStorage.getItem(CLE_ROUTE)}catch(e){}
   content.innerHTML='<button class="cta" id="ride">'+icon('play')+(perso?'Mon voyage':'La grande traversée')+'　·　'+dureeTexte(annexe.duree)+'</button>'+(annexe.songe>=0?'<button class="row" id="fastDream">'+icon('dream')+'Les quinze songes　·　'+Math.round((route.length-annexe.songe)*ESCALE/60)+' min</button>':'')+'<div class="duo"><button class="row" id="mine">'+icon('route')+'Composer mon voyage</button><button class="row" id="live">'+icon('show')+'Spectacle</button></div>'+(perso?'<button class="row" id="origin">'+icon('back')+'Revenir à la traversée d’origine</button>':'')+'<p>Le bathyscaphe suit son chemin. Tu peux aussi embarquer à l’une des '+route.length+' escales ci-dessous.</p>'+route_;
   $('ride').onclick=()=>board();if($('fastDream'))$('fastDream').onclick=()=>board(annexe.songe);
   if($('origin'))$('origin').onclick=()=>{routeOrigine();board();toast('Traversée d’origine')};
   $('mine').onclick=()=>monVoyage();$('live').onclick=()=>spectacle();
   for(let a of content.querySelectorAll('[data-leg]')){
    let i=+a.dataset.leg,[key,cell]=sets[route[i].s],pic=pictures[key],ctx=a.querySelector('canvas').getContext('2d');
    let [x,y,w,h]=cellUV(cell);
    ctx.drawImage(pic,x*pic.width,y*pic.height,w*pic.width,h*pic.height,0,0,216,128);
    a.onclick=()=>board(i)
   }
  }else{
   content.innerHTML='<p>Huit sites reliés par un même océan. Le pilote automatique prend le départ ; touche <b>Piloter</b> pour prendre les commandes.</p>'+sites.slice(0,8).map(x=>'<button class="card '+(x===site&&!rail?'active':'')+'" data-site="'+x.i+'"><img alt="" src="'+portraits['site'+x.i]+'"><span>'+x.name+'<small>'+(x.i===2?'Imaginaire':metres(x.depth))+' · '+x.desc+'</small></span>'+icon('right')+'</button>').join('');
   for(let a of content.querySelectorAll('[data-site]'))a.onclick=()=>{illumManual=false;lampU=1;queueSite(+a.dataset.site)}
  }
  $('content').scrollTop=0
 };
 $('lines').onclick=()=>select('rail');$('openSea').onclick=()=>select('free');select(mapTab)
}
const clean=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let filter='Tout',query='';
function atlas(){
 panel('Atlas du vivant','<input id="find" type="search" aria-label="Rechercher une espèce" placeholder="Nom français ou scientifique"><div id="groups" class="tabs"></div><small id="count"></small><div id="results"></div>','atlas');
 $('find').value=query;
 function list(){
  const arr=catalog.filter(x=>(filter==='Tout'||filter===x.group||filter===x.doc||filter==='Au hublot'&&cast.some(a=>a.draw&&a.data===x))&&clean(x.fr+' '+x.latin).includes(clean(query)));
  $('count').textContent=arr.length+' / '+catalog.length+' fiches';
  $('results').innerHTML=arr.map(x=>'<button class="row" data-id="'+x.id+'"><img loading="lazy" src="'+portraits[x.id]+'" alt=""><span>'+x.fr+'<small>'+x.latin+'</small></span></button>').join('')||'<p>Aucune rencontre avec ces critères.</p>';
  document.querySelectorAll('[data-id]').forEach(e=>e.onclick=()=>detail(byId[e.dataset.id]));
 }
 for(let f of ['Tout','Au hublot',...FAUNE.groupes.filter(g=>catalog.some(x=>x.group===g)),bio]){
  let b=document.createElement('button');b.textContent=f;b.className=f===filter?'on':'';b.onclick=()=>{filter=f;$('groups').querySelector('.on').className='';b.className='on';list()};$('groups').append(b)
 }
 $('find').oninput=e=>{query=e.target.value;list()};list()
}
function detail(sp){
 panel(sp.fr,'<img alt="" id="plate" src="'+portraits[sp.id]+'"><small>'+sp.group+'</small><h2>'+sp.latin+'</h2><p><em>'+sp.doc+'</em>'+(sp.d&&!sp.fiction?' · '+sp.d[0]+' à '+metres(sp.d[1]):'')+'</p><p>'+sp.note+'</p><p>'+(sp.fiction?'Cette forme de vie a été inventée pour les jardins du songe.':sp.doc===interpret?'La réponse lumineuse de cette espèce est une hypothèse artistique.':sp.doc===reflect?'Cette simulation lui prête uniquement la lumière des phares.':'Le rythme et les couleurs des émissions sont interprétés.')+'</p><button class="cta" id="watch">'+icon('eye')+'Observer en 3D</button><button class="row" id="return">'+icon('back')+'Atlas du vivant</button><button class="row" id="resume">'+icon('play')+'Reprendre la plongée</button>','detail');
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
 let e=$('helm');if(e){
  e.title=manual?'Rendre les commandes : navigation automatique':'Prendre les commandes : plongée libre';
  e.setAttribute('aria-label',e.title);e.setAttribute('aria-pressed',manual?'true':'false')
 }
 let x=$('explore');if(x){let ici=rail&&!single&&!cam.follow;x.hidden=!ici;if(ici)x.lastChild.textContent=site.dream?'Explorer ce jardin':'Explorer ce site librement'}
}
// Les deux manettes au pouce viennent de la brique pilotage/manettes.js. Elles remplissent `stick` (lu par camUpdate) et `keys`.
const manettes=MANETTES.creer({hote:$('hud'),manettes:[{id:'pad0',etiquette:'Dérive · Gaz'},{id:'pad1',etiquette:'Cap · Prof.'}],
 sortie:stick,touches:keys,classe:'pad',style:false});
function focused(a){
 let sp=(a||nearby)?.data;
 $('eyebrow').textContent=single?'Atlas   /   '+sp.group:a?'Suivi en cours':site.dream?'Songe   /   '+pad(stamp()+1)+' sur 15':rail?'Traversée   /   '+pad(wrap(leg,route.length)+1)+' sur '+route.length:'Exploration   /   '+pad(site.i+1);
 $('siteName').textContent=a?sp.fr:site.dream?gardens[stamp()]:site.name;
 $('siteName').onclick=a?resume:map;
 $('identity').innerHTML=icon(a?'back':'info')+(a?'Reprendre la plongée':sp?sp.latin:'Atlas du vivant');
 $('identity').onclick=a?resume:sp?()=>detail(sp):atlas;
 $('dream').classList.toggle('on',site.dream);pads()
}
function pilot(){
 panel('Poste de bord','<small id="sensors"></small>'+slider('power','Intensité des phares',lampU*100,0,100)+'<div class="duo"><button class="cta" id="aim">'+icon('aim')+(SUB.aim?'Libérer la visée':'Orienter les phares')+'</button><button class="row" id="center">Recentrer</button></div><p>En visée libre, glisse sur le hublot pour déplacer la lumière. Touche l’eau pour recentrer le faisceau.</p><label>Éclairage de la visite<input id="autoLight" type="checkbox" '+(!illumManual?'checked':'')+'></label><h2>Commandes</h2><button class="cta" id="free">'+icon('pilot')+(manual?'Rendre les commandes':'Prendre les commandes')+'</button><p>'+(rail?'Tu plongeras librement là où tu es. ':'')+'À gauche, avance, recule ou déplace-toi de côté. À droite, change de cap, monte ou descends. Glisse sur le hublot pour regarder autour de toi.</p>'+(!manual&&!rail&&!single?'<label>Maintenir la position<input id="hold" type="checkbox" '+(holdSite?'checked':'')+'></label>':''),'pilot');
 range('power',n=>{setPower(n/100);$('autoLight').checked=false});
 if($('hold'))$('hold').onchange=e=>holdSite=e.target.checked;
 $('autoLight').onchange=e=>{illumManual=!e.target.checked;if(!illumManual){lampU=1;$('power').value=100;$('powerVal').textContent='100 %'}};
 $('aim').onclick=()=>{SUB.aim=!SUB.aim;if(SUB.aim&&lampEff<.12)setPower(1);closePanel();toast(SUB.aim?'Glisse sur le hublot pour viser':'Visée centrée')};
 $('center').onclick=()=>{SUB.aim=false;SUB.panX=SUB.panY=cam.offYaw=cam.offPitch=0;cam.zoomGoal=1;if(cam.follow)cam.distGoal=cam.follow.guide;closePanel()};
 $('free').onclick=()=>{closePanel();piloter()};hud(true)
}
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
SOCLE.retour.ajouter(()=>{if(panelMode){closePanel();return true}if(live.on){spectacle(false);return true}if(mode){display(0);return true}return false});
window.addEventListener('keydown',e=>{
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
function options(){
 panel('Réglages','<small id="fps"></small><h2>Rendu</h2><div id="quality" class="tabs"></div><p>Le mode automatique ajuste la finesse du rendu à la cadence de ton appareil.</p>'+slider('tempo','Vitesse de la plongée',speed*100,25,200)+slider('water','Diffusion et ondulations',scatter*100,0,160)+slider('snow','Neige marine',snowAmount*100,0,100)+slider('bloom','Halo des organismes',bloom*100,0,180)+slider('volume','Volume de l’hydrophone',vol*100,0,100)+'<label>Son actif<input type="checkbox" id="audio" '+(sndOn?'checked':'')+'></label><button class="cta" id="pure">Dégager le hublot</button><button class="row" id="reset">Réglages d’origine</button>','options');
 for(let [k,n] of [['auto','Auto'],['eco','Éco'],['fine','Fin'],['hd','Très fin']]){
  let e=document.createElement('button');e.textContent=n;if(k===quality)e.className='on';
  e.onclick=()=>{quality=k;rs=({auto:Math.min(DPR,1.25),eco:.62,fine:1,hd:Math.max(1.5,DPR)})[k];$('quality').querySelector('.on').className='';e.className='on';resize();render();hud(true)};$('quality').append(e)
 }
 range('tempo',v=>speed=v/100);range('water',v=>scatter=v/100);range('snow',v=>snowAmount=v/100);range('bloom',v=>bloom=v/100);range('volume',v=>{vol=v/100;if(sndOn&&!paused)master.gain.setTargetAtTime(vol,AC.currentTime,.08)});
 $('audio').onchange=toggleSound;$('pure').onclick=()=>{closePanel();display(2)};
 $('reset').onclick=()=>{quality='auto';rs=Math.min(1.25,DPR);speed=lampU=scatter=1;illumManual=SUB.aim=holdSite=false;bloom=1.07;vol=.5;snowAmount=.83;if(sndOn)toggleSound();display(0);options()};hud(true)
}
function guide(){
 panel('À bord de Néréide','<small>Abysses　/　Guide de plongée</small><h2>Prends le temps de regarder</h2>'+
 rub('route','La traversée','Le bathyscaphe suit son chemin, de la surface au bord de la fosse, puis à travers les quinze songes. Touche une créature pour l’éveiller.')+
 rub('map','Sites','Choisis une escale de la traversée, ou passe en plongée libre dans l’un des huit sites.')+
 rub('atlas','Atlas','Quarante fiches. Chacune s’observe en 3D, avec l’étiquette honnête de ce que l’on sait de sa lumière.')+
 rub('dream','Songe','Seize minutes dans les jardins imaginaires, au rythme de leurs partitions.')+
 rub('lamp','Phares','Éteins-les : le plancton s’allume dans ton sillage, l’œil s’habitue, certaines espèces ne se montrent que dans le noir.')+
 rub('pilot','Piloter','Prends les commandes en plongée libre. À gauche, avance ou glisse de côté ; à droite, cap et profondeur. Touche à nouveau pour rendre les commandes.')+
 rub('eye','Vue','Atténue les instruments, puis dégage le hublot. L’œil en haut à droite les rappelle.')+
 rub('aim','Cadrans','Le cadran de gauche envoie un ping sonar, celui de droite ouvre le poste de bord : intensité et orientation des phares.')+
 rub('show','Spectacle','La régie des songes : des pads pour jouer les figures, les couleurs et les phares, en direct ou à enregistrer.')+
 rub('photo','Photo','La touche P enregistre une image du hublot, sans les instruments.')+
 '<details><summary>Raccourcis clavier</summary><p>Espace : pause. Flèches gauche et droite : escale précédente ou suivante. B : atlas. L : phares. S : son. I : vue. F : plein écran. C : piloter. P : photo. N : ce guide. En pilotage libre : ZQSD ou WASD pour avancer et glisser, flèches pour le cap et la poussée, R et X pour monter et descendre.</p></details>'+
 '<p>En plongée libre, <b>touche</b> un animal pour le suivre, touche-le encore pour t’approcher, glisse pour tourner autour de lui et pince pour ajuster la distance. Touche l’eau pour le laisser repartir. <b>Garde le doigt posé</b> sur une créature pour susciter une réponse : certaines ont besoin d’obscurité ou de repos.</p><button class="cta" id="trip">Entrer dans le songe</button>'+'<h2>Notes du naturaliste</h2><p>La plongée rassemble plusieurs océans et agrandit les plus petites espèces. Les profondeurs sont indicatives. Les mesures de bord, les trajets et les rencontres sont simulés. La plaine psychédélique et les deux derniers sites relèvent entièrement de la fiction.</p><p>Le lac de saumure, la chute de baleine, les éponges de verre et la fosse sont des tableaux composés : les phénomènes sont réels (lacs de saumure au fond du golfe du Mexique, carcasses de baleines colonisées par des bactéries et des vers, forêts d’éponges hexactinellides, fosses hadales), leurs images ne sont pas des photographies.</p><p>Les fumeurs noirs abritent ici des vers tubicoles <i>Riftia pachyptila</i> et des moules évoquant <i>Bathymodiolus thermophilus</i>. Ces colonies appartiennent au décor. À Lost City, les édifices de carbonate sont clairs. Regarde les panaches monter à contre-courant de la neige marine.</p><details><summary>Repères scientifiques</summary>MBARI · Bloody-belly comb jelly, Giant phantom jelly, Bioluminescence. NOAA Ocean Exploration · Marine snow, The Medusa, Hydrothermal vents, Lost City. E/V Nautilus · Halitrephes. Robison et al. (2003), doi 10.2307/1543231. Markova et al. (2012), FEBS Journal 279. Herring et Widder (2004), Marine Biology 146. Haddock, Moline et Case (2010), Bioluminescence in the Sea. Les effets lumineux non confirmés sont signalés dans l’atlas.</details><details><summary>Crédits</summary>Ce module est issu de duels arena.ai. Le hublot et les paysages sont des images générées sur arena.ai pour cette plongée et intégrées en WebP. Six tableaux de plus (le noir habité, la surface vue d’en dessous, le lac de saumure, la chute de baleine, les éponges de verre, la fosse) et les deux cadres du hublot en portrait sont des images générées pour cette version. Les animaux mobiles sont calculés en direct. Aux six paysages d’origine se joignent seize tableaux inédits. Une trouée propre à chaque décor détermine six plans de profondeur découpés en secteurs et animés sur le rail. Les feuillages proches sont des volumes indépendants. Les fonds de l’exploration sont maillés et texturés en temps réel. Les cachalots du lointain sont des silhouettes animées. Les sons sont synthétisés en Web Audio.<br><br>Motifs des tissus avec psrdnoise de Stefan Gustavson et Ian McEwan (MIT, github.com/stegu/psrdnoise). Filtre 1 € de Casiez, Roussel et Vogel (2012, github.com/casiez/OneEuroFilter) réimplémenté pour le toucher. Comportement des bancs inspiré de Craig Reynolds (red3d.com/cwr/boids). Chaînes de Müller et al. (2012), halo multi-échelle inspiré de Jimenez (2014), transparence prémultipliée. Typographies Space Grotesk, Cormorant Garamond et IBM Plex Mono (SIL OFL, via Fontsource).</details><details><summary>Licences MIT et SIL OFL</summary>'+$('legal').innerHTML+'</details>','help');
 $('trip').onclick=()=>$('dream').click()
}
let lastHud=-1;
function hud(force=false){
 if(!force&&time-lastHud<.075)return;lastHud=time;
 let deg=((Math.atan2(cam.F[0],-cam.F[2])*180/PI+360)%360),temp=(1.74+4.8*Math.exp(-dir.depth/810)+13*Math.exp(-dir.depth/160)+.09*sin(.24*time)).toFixed(1).replace('.',',')+' °C';
 if($('fps'))$('fps').textContent=canvas.width+' × '+canvas.height+'  ·  '+(showFPS?Math.round(showFPS)+' i/s':'En mesure');
 if($('sensors'))$('sensors').textContent=site.dream?'Sondes hors domaine':temp+' · '+(34.83+.05*sin(.13*time)).toFixed(2).replace('.',',')+' ‰ · O₂ '+(3.47+sin(.07*time)).toFixed(1).replace('.',',')+' ml/l · '+(v3.len(velocity)*1.944).toFixed(1).replace('.',',')+' nd';
 if(mode===2)return;

 $('navText').innerHTML=(paused?'Pause':single||cam.follow?'Suivi':rail?'Traversée':manual?'Pilotage libre':holdSite?'En station':'Plongée auto')+'<span>'+(rail?fmt(routeTime-rideStart*64)+' / '+fmt((rideEnd-rideStart)*64):manual?(v3.len(velocity)*1.944).toFixed(1).replace('.',',')+' nd':fmt(clock)+'　×'+(cam.follow?cam.follow.guide/cam.dist:cam.zoom).toFixed(1).replace('.',','))+'</span>';
 $('progress').style.width=100*(rail?(routeTime/64-rideStart)/(rideEnd-rideStart):wrap(-cam.P[2]+10,AIR)/AIR)+'%';
 $('depth').textContent=metres(Math.max(0,dir.depth));$('temp').textContent=site.dream?'SONGE':temp;
 $('lamp').classList.toggle('on',lampEff>.06);$('helm').classList.toggle('on',manual);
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
let lock=null;
function awake(){touchUI();if(!lock&&navigator.wakeLock&&!document.hidden){lock=true;navigator.wakeLock.request('screen').then(l=>{lock=l;l.onrelease=()=>lock=null}).catch(()=>lock=null)}}
document.addEventListener('visibilitychange',()=>{last=performance.now();if(!document.hidden)awake();if(AC&&sndOn)master.gain.setTargetAtTime(document.hidden||paused?0:vol,AC.currentTime,.25)});
document.addEventListener('pointerdown',awake,true);
