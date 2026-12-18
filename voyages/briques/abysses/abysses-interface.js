// Abysses — interface : gestes sur le hublot (tap, glissé, pincement, molette), icônes (paths, icon), boutons et dock, panneaux
// (panel, map, atlas, detail, options, guide), pilotage (switchPilot, pads, manettes), clavier, HUD (hud), veille d'écran (awake).
// Dépend de : tous les fichiers précédents ; abysses-images-vignettes.js (IMAGES_VIGNETTES) ; le gabarit <template id="legal"> de la page.
'use strict';

const ptr=new Map(), fx=new OneEuro(1.2,0.012), fy=new OneEuro(1.2,0.012);let pinch=null, lpT=0;
function tap(x,y){
  if(SUB.aim){SUB.aim=false;toast('Visée centrée');return}if(single&&!pick(x,y)){resume();return}const h=pick(x,y);
  if(h){if(rail){stimulate(h);return}if(cam.follow===h)cam.distGoal=cam.distGoal>h.minD*1.35?h.minD*1.12:h.viewD;else follow(h);haptic(8);}
  else if(cam.follow)release();
  else touchWater(x,y,true);
}
canvas.addEventListener('pointerdown',e=>{
  try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t0:performance.now(),moved:false,long:false});
  if(ptr.size===1){
    fx.reset();fy.reset();const id=e.pointerId;clearTimeout(lpT);
    lpT=setTimeout(()=>{const p=ptr.get(id);if(!p||p.moved||ptr.size!==1)return;p.long=true;
      const h=pick(p.x,p.y);if(h){stimulate(h);haptic(18);}else touchWater(p.x,p.y,true);},480);
  }else if(ptr.size===2){
    const a=[...ptr.values()];a.forEach(p=>{p.moved=true;p.fx=undefined;});
    pinch={d0:Math.max(20,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)),dist0:cam.distGoal,z0:cam.zoomGoal};
  }
});
canvas.addEventListener('pointermove',e=>{
  const p=ptr.get(e.pointerId);if(!p)return;
  if(ptr.size===1){
    const now=performance.now()/1000,nx=fx.f(e.clientX,now),ny=fy.f(e.clientY,now);
    if(!p.moved&&Math.hypot(e.clientX-p.x0,e.clientY-p.y0)>9)p.moved=true;
    if(p.moved){
      if(p.fx===undefined){p.fx=nx;p.fy=ny;}
      const dx=nx-p.fx,dy=ny-p.fy,k=0.0045/cam.zoom;p.fx=nx;p.fy=ny;
      if(site.dream&&time-(SUB.lastSpark||0)>.11&&!cam.follow&&!SUB.aim){SUB.lastSpark=time;touchWater(nx,ny,false)}if(SUB.aim){SUB.panX=clamp(SUB.panX-dx*k*1.4,-0.85,0.85);SUB.panY=clamp(SUB.panY-dy*k*1.4,-0.55,0.55);}
      else if(cam.follow){cam.yaw-=dx*k*1.4;cam.pitch=clamp(cam.pitch+dy*k*1.4,-1.3,1.3);}
      else if(!rail){cam.offYaw-=dx*k;cam.offPitch=clamp(cam.offPitch+dy*k,-0.9,0.9);cam.offT=time;}
    }
  }
  p.x=e.clientX;p.y=e.clientY;
  if(ptr.size===2&&pinch){
    const a=[...ptr.values()],r=pinch.d0/Math.max(20,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y));
    if(cam.follow)cam.distGoal=clamp(pinch.dist0*r,cam.follow.minD,cam.follow.maxD);else cam.zoomGoal=clamp(pinch.z0/r,1,2.4);
  }
});
function ptrUp(e){
  const p=ptr.get(e.pointerId);if(!p)return;ptr.delete(e.pointerId);clearTimeout(lpT);
  if(ptr.size<2)pinch=null;
  for(const q of ptr.values()){q.moved=true;q.fx=undefined;}fx.reset();fy.reset();
  if(e.type==='pointerup'&&!p.moved&&!p.long&&performance.now()-p.t0<450)tap(p.x,p.y);
}
canvas.addEventListener('pointerup',ptrUp);canvas.addEventListener('pointercancel',ptrUp);
canvas.addEventListener('wheel',e=>{e.preventDefault();const r=Math.exp(e.deltaY*0.0012);
  if(cam.follow)cam.distGoal=clamp(cam.distGoal*r,cam.follow.minD,cam.follow.maxD);else cam.zoomGoal=clamp(cam.zoomGoal/r,1,2.4);},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());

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
 aim:'M2 12h6m8 0h6M12 2v6m0 8v6M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',back:'M20 12H4m7-7-7 7 7 7'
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
 else if(rail)board(wrap(leg+delta,22));else queueSite(wrap(site.i+delta,8))
}
add('tools','bSnd','mute','Son du bathyscaphe',toggleSound);
add('tools','settings','opts','Réglages',options);
add('tools','help','info','Guide et crédits',guide);
add('tools','full','full','Plein écran',full);
add('flight','prev','left','Précédent',()=>next(-1));
add('flight','pause','pause','Pause',togglePause);
add('flight','next','right','Suivant',()=>next(1));
add('dock','sites','map','Sites de plongée',map,'Sites');
add('dock','library','atlas','Atlas du vivant',()=>atlas(),'Atlas');
add('dock','dream','dream','Voyage féerique de 16 minutes',()=>{holdSite=false;auto=true;speed=1;illumManual=false;lampU=1;queueSite(8)},'Songe');
add('dock','lamp','lamp','Allumer ou éteindre les phares',toggleLamp,'Phares');
add('dock','helm','pilot','Pilotage et faisceau',switchPilot,'Piloter');
add('dock','view','eye','Atténuer ou masquer le cockpit',()=>display(mode+1),'Vue');
$('restore').innerHTML=icon('eye');$('restore').onclick=()=>display(0);
$('brand').onclick=guide;$('identity').onclick=()=>{let a=cam.follow||cast[0];if(a)detail(a.data)};
$('siteName').onclick=map;$('sonar').onclick=()=>{sonar();$('ring').className='';void $('ring').offsetWidth;$('ring').className='pulse'};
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
function map(){
 let section=(title,body)=>'<h2>'+title+'</h2>'+body;
 let menu='<div class="tabs"><button id="lines">Voyage sur rail</button><button id="openSea">Exploration 3D</button></div>';
 panel('Sites de plongée',menu+'<section id="chart"></section>','map');
 const select=name=>{
  mapTab=name;
  $('lines').className=name==='rail'?'on':'';
  $('openSea').className=name==='free'?'on':'';
  let content=$('chart');
  if(name==='rail'){
   let route=sets.map(([key,cell],i)=>{
    let a=legInfo(i),sp=sites[a.i],title=i<7?sp.name:gardens[i-7];
    return (i===7?'<h2>II · Les quinze songes</h2>':'')+'<button class="card stop '+(rail&&wrap(leg,22)===i?'active':'')+'" data-leg="'+i+'"><canvas aria-hidden="true" width="216" height="128"></canvas><span><small>'+pad(i+1)+'　'+fmt(i*64)+'</small>'+title+'</span>'+icon('right')+'</button>'
   }).join('');
   content.innerHTML='<button class="cta" id="ride">'+icon('play')+'La grande traversée　·　23 min 28</button><button class="row" id="fastDream">'+icon('dream')+'Les quinze songes　·　16 min</button><p>Le bathyscaphe suit son chemin. Tu peux aussi embarquer à l’une des 22 escales ci-dessous.</p>'+section('I · Sous la surface',route);
   $('ride').onclick=()=>board();$('fastDream').onclick=()=>board(7);
   for(let a of content.querySelectorAll('[data-leg]')){
    let i=+a.dataset.leg,[key,cell]=sets[i],pic=pictures[key],ctx=a.querySelector('canvas').getContext('2d');
    let [x,y,w,h]=cellUV(cell);
    ctx.drawImage(pic,x*pic.width,y*pic.height,w*pic.width,h*pic.height,0,0,216,128);
    a.onclick=()=>board(i)
   }
  }else{
   content.innerHTML='<p>Huit sites reliés par un même océan. Le pilote automatique prend le départ. Appuie sur <b>Piloter</b> pour sortir de sa trajectoire.</p>'+sites.slice(0,8).map(x=>'<button class="card '+(x===site&&!rail?'active':'')+'" data-site="'+x.i+'"><img alt="" src="'+portraits['site'+x.i]+'"><span>'+x.name+'<small>'+(x.i===2?'Imaginaire':metres(x.depth))+' · '+x.desc+'</small></span>'+icon('right')+'</button>').join('');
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
 for(let f of ['Tout','Au hublot','Méduses','Cténophores','Siphonophores',bio,'Songe']){
  let b=document.createElement('button');b.textContent=f;b.className=f===filter?'on':'';b.onclick=()=>{filter=f;$('groups').querySelector('.on').className='';b.className='on';list()};$('groups').append(b)
 }
 $('find').oninput=e=>{query=e.target.value;list()};list()
}
function detail(sp){
 panel(sp.fr,'<img alt="" id="plate" src="'+portraits[sp.id]+'"><small>'+sp.group+'</small><h2>'+sp.latin+'</h2><p><em>'+sp.doc+'</em>'+(sp.d&&!sp.fiction?' · '+sp.d[0]+' à '+metres(sp.d[1]):'')+'</p><p>'+sp.note.replaceAll(' ; ','. ')+'</p><p>'+(sp.fiction?'Cette forme de vie a été inventée pour les jardins du songe.':sp.doc===interpret?'La réponse lumineuse de cette espèce est une hypothèse artistique.':sp.doc===reflect?'Cette simulation lui prête uniquement la lumière des phares.':'Le rythme et les couleurs des émissions sont interprétés.')+'</p><button class="cta" id="watch">'+icon('eye')+'Observer en 3D</button><button class="row" id="return">'+icon('back')+'Atlas du vivant</button><button class="row" id="resume">'+icon('play')+'Reprendre la plongée</button>','detail');
 $('watch').onclick=()=>queueSite(pickSite(sp.id),0,sp.id);$('return').onclick=atlas;$('resume').onclick=resume;
}
function slider(id,label,n,min,max,unit=' %'){return '<label for="'+id+'">'+label+'<small id="'+id+'Val">'+Math.round(n)+unit+'</small></label><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" value="'+Math.round(n)+'">'}
function range(id,fn,unit=' %'){$(id).oninput=e=>{$(id+'Val').textContent=e.target.value+unit;fn(+e.target.value)}}
function resume(){
 if(single){recall=bookmark;let b=bookmark||{i:0,k:0,rail:false};install(b.i,b.k,null,b.rail?Math.floor(b.t/64):-1,b.rail?b.t%64:0);if(b.rail){rideStart=b.start;rideEnd=b.end}return}
 release();closePanel();paused=false;syncPlay();cam.zoomGoal=1;pads()
}
function switchPilot(){
 if(single){resume();return}
 if(rail){pilot();return}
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
  let label=single?'Retour':rail?'À bord':manual?'Auto':'Piloter';
  if(e.textContent!==label)e.innerHTML=icon('pilot')+label;
  e.title=rail?'Éclairage et télémétrie':manual?'Reprendre la navigation automatique':'Pilotage libre';
  e.setAttribute('aria-label',single?'Retour':e.title)
 }
}
for(let j of [0,1]){
 let e=document.createElement('div');e.className='pad';e.id='pad'+j;e.innerHTML='<i></i><span>'+(j?'Cap · Prof.':'Dérive · Gaz')+'</span>';
 $('hud').append(e);e.pid=null;
 const move=ev=>{
  if(ev.pointerId!==e.pid)return;
  let b=e.getBoundingClientRect(),x=ev.clientX-b.left-b.width/2,y=ev.clientY-b.top-b.height/2;
  let d=Math.hypot(x,y),m=.34*b.width,k=Math.min(d,m)/Math.max(d,1);
  let u=stick[j];let amp=pow(clamp((d/m-.065)/.935,0,1),1.32);u[0]=x/Math.max(1,d)*amp;u[1]=y/Math.max(1,d)*amp;
  e.firstChild.style.transform='translate('+x*k+'px,'+y*k+'px)'
 };
 e.onpointerdown=ev=>{if(e.pid!=null)return;e.pid=ev.pointerId;e.setPointerCapture(e.pid);move(ev)};
 e.onpointermove=move;
 e.onlostpointercapture=e.onpointerup=e.onpointercancel=ev=>{if(e.pid===ev.pointerId){stick[j].fill(0);e.pid=null;e.firstChild.style.transform=''}}
}
function focused(a){
 let sp=(a||nearby)?.data;
 $('eyebrow').textContent=single?'Atlas   /   '+sp.group:a?'Suivi en cours':site.dream?'Songe   /   '+pad(stamp()+1)+' sur 15':rail?'Traversée   /   '+pad(wrap(leg,22)+1)+' sur 22':'Exploration   /   '+pad(site.i+1);
 $('siteName').textContent=a?sp.fr:site.dream?gardens[stamp()]:site.name;
 $('siteName').onclick=a?resume:map;
 $('identity').innerHTML=icon(a?'back':'info')+(a?'Reprendre la plongée':sp?sp.latin:'Atlas du vivant');
 $('identity').onclick=a?resume:sp?()=>detail(sp):atlas;
 $('dream').classList.toggle('on',site.dream);pads()
}
function pilot(){
 panel('Poste de pilotage','<small id="sensors"></small>'+slider('power','Intensité des phares',lampU*100,0,100)+'<div class="duo"><button class="cta" id="aim">'+icon('aim')+(SUB.aim?'Libérer la visée':'Orienter les phares')+'</button><button class="row" id="center">Recentrer</button></div><p>En visée libre, glisse sur le hublot pour déplacer la lumière. Touche l’eau pour recentrer le faisceau.</p><label>Éclairage de la visite<input id="autoLight" type="checkbox" '+(!illumManual?'checked':'')+'></label>'+(rail?'<h2>Sur le rail</h2><p>La caméra suit le parcours. Pince pour changer le grossissement. Les joysticks sont disponibles en exploration.</p><button class="cta" id="free">Passer à l’exploration 3D</button>':single?'<button class="cta" id="free">Retour à la plongée</button>':'<h2>Propulsion</h2><button class="cta" id="free">'+(manual?'Reprendre la navigation automatique':'Prendre les commandes')+'</button><p>À gauche, avance, recule ou déplace-toi de côté. À droite, change de cap, monte ou descends. Glisse sur le hublot pour regarder autour de toi.</p>'+(!manual?'<label>Maintenir la position<input id="hold" type="checkbox" '+(holdSite?'checked':'')+'></label>':'')),'pilot');
 range('power',n=>{setPower(n/100);$('autoLight').checked=false});
 if($('hold'))$('hold').onchange=e=>holdSite=e.target.checked;
 $('autoLight').onchange=e=>{illumManual=!e.target.checked;if(!illumManual){lampU=1;$('power').value=100;$('powerVal').textContent='100 %'}};
 $('aim').onclick=()=>{SUB.aim=!SUB.aim;if(SUB.aim&&lampEff<.12)setPower(1);closePanel();toast(SUB.aim?'Glisse sur le hublot pour viser':'Visée centrée')};
 $('center').onclick=()=>{SUB.aim=false;SUB.panX=SUB.panY=cam.offYaw=cam.offPitch=0;cam.zoomGoal=1;if(cam.follow)cam.distGoal=cam.follow.guide;closePanel()};
 $('free').onclick=()=>{closePanel();if(rail){install(site.dream?2:site.i);switchPilot()}else switchPilot()};hud(true)
}
window.addEventListener('blur',resetInput);
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(panelMode)closePanel();else if(mode)display(0);else resume();return}
 if(panelMode||e.ctrlKey||e.metaKey||e.altKey)return;
 let k=e.key.toLowerCase();
 if(manual&&['a','w','z','q','s','d','r','x','arrowleft','arrowright'].includes(k)){keys.add(k);e.preventDefault();return}
 if(!rail&&(k==='arrowup'||k==='arrowdown')){SUB.thr=k==='arrowup'?1:-1;return}
 if(e.repeat)return;
 const f={b:atlas,l:toggleLamp,s:toggleSound,i:()=>display(mode+1),f:full,p:switchPilot,n:guide,' ':togglePause,arrowright:()=>next(1),arrowleft:()=>next(-1)}[k];if(f){e.preventDefault();f()}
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
 panel('À bord de Néréide','<small>Abysses　/　Guide de plongée</small><h2>Prends le temps de regarder</h2><p><b>Sites</b> ouvre la grande traversée sur rail et huit escales en relief. Le pilote automatique avance tant que tu ne prends pas les commandes. En exploration, <b>Piloter</b> affiche deux joysticks. À gauche, avance ou glisse de côté. À droite, change de cap ou de profondeur. Reviens en mode automatique avec <b>Auto</b>. Dans <em>Sites</em>, passe de <b>Voyage sur rail</b> à <b>Exploration 3D</b> pour entrer dans la plaine psychédélique. La touche <em>Songe</em> lance directement seize minutes dans les jardins imaginaires. <b>Vue</b> atténue les instruments, puis dégage le hublot. L’œil en haut à droite les rappelle.</p><p>En exploration, <b>touche</b> un animal pour le suivre. Touche-le encore pour t’approcher. Glisse pour tourner autour de lui et pince pour ajuster la distance. Touche l’eau pour le laisser repartir.</p><p><b>Garde le doigt posé</b> sur une créature pour susciter une réponse. Certaines ont besoin d’obscurité ou de repos. Sur le rail, la caméra suit le parcours et un simple toucher suffit pour éveiller un animal.</p><p>Le cadran de gauche envoie un <b>ping sonar</b>. Celui de droite ouvre le pilotage. Essaie de déplacer le faisceau dans la neige marine. Avec le son activé, la poussée module le grondement de la coque. Chaque jardin possède sa propre phrase musicale.</p><p>Au clavier, P ouvre le pilotage. Utilise ZQSD ou WASD pour te déplacer, les flèches pour le cap et la poussée, R et X pour monter et descendre. Espace suspend le temps. B ouvre l’atlas, L bascule les phares, I change la vue, F le plein écran et S le son en mode automatique.</p><button class="cta" id="trip">Entrer dans le songe</button><h2>Notes du naturaliste</h2><p>La plongée rassemble plusieurs océans et agrandit les plus petites espèces. Les profondeurs sont indicatives. Les mesures de bord, les trajets et les rencontres sont simulés. La plaine psychédélique et les deux derniers sites relèvent entièrement de la fiction.</p><p>Les fumeurs noirs abritent ici des vers tubicoles <i>Riftia pachyptila</i> et des moules évoquant <i>Bathymodiolus thermophilus</i>. Ces colonies appartiennent au décor. À Lost City, les édifices de carbonate sont clairs. Regarde les panaches monter à contre-courant de la neige marine.</p><details><summary>Repères scientifiques</summary>MBARI · Bloody-belly comb jelly, Giant phantom jelly, Bioluminescence. NOAA Ocean Exploration · Marine snow, The Medusa, Hydrothermal vents, Lost City. E/V Nautilus · Halitrephes. Robison et al. (2003), doi 10.2307/1543231. Markova et al. (2012), FEBS Journal 279. Herring et Widder (2004), Marine Biology 146. Haddock, Moline et Case (2010), Bioluminescence in the Sea. Les effets lumineux non confirmés sont signalés dans l’atlas.</details><details><summary>Crédits</summary>Ce module est issu de duels arena.ai. Le hublot et les paysages sont des images générées sur arena.ai pour cette plongée et intégrées en WebP. Les animaux mobiles sont calculés en direct. Aux six paysages d’origine se joignent seize tableaux inédits. Une trouée propre à chaque décor détermine six plans de profondeur découpés en secteurs et animés sur le rail. Les feuillages proches sont des volumes indépendants. Les fonds de l’exploration sont maillés et texturés en temps réel. Les cachalots du lointain sont des silhouettes animées. Les sons sont synthétisés en Web Audio.<br><br>Motifs des tissus avec psrdnoise de Stefan Gustavson et Ian McEwan (MIT, github.com/stegu/psrdnoise). Filtre 1 € de Casiez, Roussel et Vogel (2012, github.com/casiez/OneEuroFilter) réimplémenté pour le toucher. Comportement des bancs inspiré de Craig Reynolds (red3d.com/cwr/boids). Chaînes de Müller et al. (2012), halo multi-échelle inspiré de Jimenez (2014), transparence prémultipliée. Typographies Space Grotesk, Cormorant Garamond et IBM Plex Mono (SIL OFL, via Fontsource).</details><details><summary>Licences MIT et SIL OFL</summary>'+$('legal').innerHTML+'</details>','help');
 $('trip').onclick=()=>$('dream').click()
}
let lastHud=-1;
function hud(force=false){
 if(!force&&time-lastHud<.075)return;lastHud=time;
 let deg=((Math.atan2(cam.F[0],-cam.F[2])*180/PI+360)%360),temp=(1.74+4.8*Math.exp(-dir.depth/810)+.09*sin(.24*time)).toFixed(1).replace('.',',')+' °C';
 if($('fps'))$('fps').textContent=canvas.width+' × '+canvas.height+'  ·  '+(showFPS?Math.round(showFPS)+' i/s':'En mesure');
 if($('sensors'))$('sensors').textContent=site.dream?'Sondes hors domaine':temp+' · '+(34.83+.05*sin(.13*time)).toFixed(2).replace('.',',')+' ‰ · O₂ '+(3.47+sin(.07*time)).toFixed(1).replace('.',',')+' ml/l · '+(v3.len(velocity)*1.944).toFixed(1).replace('.',',')+' nd';
 if(mode===2)return;

 $('navText').innerHTML=(paused?'Pause':single||cam.follow?'Suivi':rail?'Sur le rail':manual?'Pilotage libre':holdSite?'En station':'Plongée auto')+'<span>'+(rail?fmt(routeTime-rideStart*64)+' / '+fmt((rideEnd-rideStart)*64):manual?(v3.len(velocity)*1.944).toFixed(1).replace('.',',')+' nd':fmt(clock)+'　×'+(cam.follow?cam.follow.guide/cam.dist:cam.zoom).toFixed(1).replace('.',','))+'</span>';
 $('progress').style.width=100*(rail?(routeTime/64-rideStart)/(rideEnd-rideStart):wrap(-cam.P[2]+10,AIR)/AIR)+'%';
 $('depth').textContent=metres(dir.depth);$('temp').textContent=site.dream?'SONGE':temp;
 $('lamp').classList.toggle('on',lampEff>.06);$('helm').classList.toggle('on',manual||SUB.aim);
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
