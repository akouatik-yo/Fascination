// Abysses — voyage : choix des lieux (pickSite, direction, legInfo), installation d'une escale ou d'un site (queueSite, board, install),
// arrivées et rencontres (arrive, encounter, direct), rail (stageZ, entrances, meeting, sendGuest, gardensAlong), mousse, sonar et stimulation,
// chorégraphie des songes (choreo) et tous les crochets de lueurs (glowHooks.push), dans leur ordre d'origine.
// Dépend de : abysses-itineraire.js, abysses-etat.js, abysses-faune-*.js, abysses-decor.js.
'use strict';

function pickSite(id){if(byId[id].fiction)return ['lumen','cor','ombre','graines','dream-spirale'].includes(id)?9:8;
 let k=({atolla:4,prism:2,beroe:1,lampo:1,sipho:3,benthocodon:7,bentho:7,crossota:6})[id];
 if(k!==undefined)return k;
 // Le premier lieu d'exploration qui la rencontre ; sinon l'escale du rail seul qui l'accueille (lac, chute, éponges, fosse), vue depuis son lieu libre le plus proche.
 let s=sites.find(s=>!s.rail&&s.shots.some(g=>g.split(' ').includes(id)))||sites.find(s=>s.rail&&s.shots.some(g=>g.split(' ').includes(id)));
 return s?(s.rail?libreDe(s.i):s.i):0}
function direction(a,t){
 let f=a.phase,tt=t*.13+f;
 if(a.id==='beroe'||a.id==='lampo')return v3.norm([.62*cos(tt*.75),.68,.7*sin(tt*.9)]);
 if(a.id==='stygiomedusa')return v3.norm([.67,.51,.28+.26*cos(tt)]);if(a.id==='atolla')return v3.norm([.28*sin(tt),.49+.43*cos(tt),.72]);
 return v3.norm([.39*cos(tt*.87)+.18*sin(tt*1.6),.9,.26+.36*sin(tt*.72)]);
}

// Une espèce retirée ou fondue avec une autre (les deux Benthocodon) : on prend celle qui existe encore.
const FUSIONS={bentho:'benthocodon',benthocodon:'bentho'};
function known(id){
 if(byId[id])return id;
 const a=(typeof FAUNE!=='undefined'&&FAUNE.alias&&FAUNE.alias[id])||FUSIONS[id];
 return a&&byId[a]?a:null
}
// La distribution des escales proposée par la faune (FAUNE.escales : rencontres du lieu et rendez-vous [seconde, espèce]) :
// appliquée aux lieux et à la route, en ne gardant que les espèces qui ont une fiche.
function appliquerFaune(){
 const E=typeof FAUNE!=='undefined'&&FAUNE.escales;if(!E)return;
 const lieu={noir:3,saumure:11,baleine:12,eponges:13,fosse:14};
 for(const [nom,e] of Object.entries(E)){
  const i=lieu[nom];if(i===undefined)continue;
  const shots=(e.shots||[]).map(l=>l.split(' ').map(known).filter(Boolean).join(' ')).filter(Boolean);
  if(shots.length)sites[i].shots=shots;
  planFaune[nom]=(e.rdv||[]).map(([t,id])=>[t,known(id)]).filter(r=>r[1]);
 }
 for(const [nom,rdv] of Object.entries(planFaune)){
  const s=nom==='noir'?2:setByName[nom];
  for(const e of route)if(e.s===s&&!e.compose)e.rdv=rdv.map(r=>r.slice());
 }
 planifier()
}
appliquerFaune();
// legInfo, routeSet et la route elle-même sont dans abysses-itineraire.js.
let firstSet=0,spawnClock=0,serial=0,nearby=null,rideEnd=route.length,curtain=0,accueil=true;
function queueSite(i,k=0,id=null){
 if(id&&!single)bookmark={i:site.i,k:shot,rail,t:routeTime,end:rideEnd,start:rideStart,p:cam.P.slice(),heading,manual,elapsed,holdSite,illumManual,lampU,yaw:cam.offYaw,pitch:cam.offPitch,zoom:cam.zoom};
 i=wrap(i,10);
 install(i,k,id,id?-1:legOf(i,k))
}
function board(n=0){let a=legInfo(n);speed=1;illumManual=false;lampU=1;install(a.i,a.k,null,n)}
// Position, dans la route, de la première escale d'un lieu (les jardins, les escales du rail seul) ; −1 : lieu d'exploration libre.
function legOf(i,k=0){return i<8?-1:route.findIndex(e=>e.i===i&&e.k===k)}
function install(i,k=0,id=null,n=undefined,offset=0){
 // L'accueil : le premier lieu installé au chargement est la Traversée (descente comprise) ; ?scene=… garde l'exploration.
 if(accueil){accueil=false;if(n===undefined&&!id&&i===0&&!params.get('scene')){n=0}}
 if(n===undefined)n=id?-1:legOf(i,k);
 if(n>=0&&!id){let a=legInfo(n);i=a.i;k=a.k}
 closePanel();paused=false;syncPlay();manual=false;trim=1;auto=true;holdSite=false;resetInput();
 rail=n>=0;leg=firstSet=rideStart=n;rideEnd=route.length;routeTime=n*ESCALE+offset;
 elapsed=offset;shot=k;site=sites[i];single=!!id;serial=0;fish.age=-1;foam.length=0;foamBudget=0;spawnClock=4;pod=[];nearby=null;
 time=Math.max(time,.01);cam.P=[0,0,rail?-pathAt(routeTime):-(single&&site.dream?2:i)*AIR];cam.F=[0,0,-1];cam.follow=null;
 cam.offYaw=cam.offPitch=heading=turn=SUB.panX=SUB.panY=0;SUB.aim=false;velocity=[0,0,0];cam.zoom=cam.zoomGoal=1;
 dir.depth=site.depth;dir.lampAuto=illumManual||single?1:site.i===3?.06:1;lampUs=lampU;lampEff=lampUs*dir.lampAuto;
 if(recall){
  manual=recall.manual;heading=recall.heading;holdSite=recall.holdSite;
  cam.offYaw=recall.yaw;cam.offPitch=recall.pitch;cam.P=recall.p.slice();
  cam.zoom=cam.zoomGoal=recall.zoom;elapsed=recall.elapsed;
  illumManual=recall.illumManual;lampU=lampUs=recall.lampU;
  rideStart=recall.start;rideEnd=recall.end;if(rail)firstSet=leg-2;
  recall=null
 }
 camUpdate(.001);velocity=[0,0,0];seedSnow();glows.length=0;impulse=null;
 for(let a of animals)a.alive=false;cast=[];
 let ids=id?[id]:site.shots[k].split(' ');
 for(let j=0;j<ids.length;j++)arrive(ids[j],j);
 if(single){lampU=lampUs=1;follow(cast[0])}
 nearby=cast[0];focused(cam.follow);hud(true);touchUI();scheduleMusic=0;pads()
}
function arrive(id,j=-1){
 id=known(id);if(!id)return;
 let a=actor(id);if(a.alive)return;
 let ord=serial++,sg=j===0?1:ord%2?-1:1,phase=ord*2.39+time*.15;
 let d=j===0?Math.max(2.45,a.guide*1.08):j>0?Math.max(5.1+j*2.9,a.guide*1.6):20.8;
 let side=j<0&&(manual||holdSite||ord%3!==1)&&a.guide<10&&a.kind!=="tree";
 // Distance d'entrée et vitesse sont fixées à la naissance de la trajectoire.
 let drift=(.084+.044*abs(sin(phase)))*(rail?.86:1);
 let travel=rail?.106:manual||holdSite?.07:cruise;
 if(side)d=Math.max(a.guide*1.33,rnd(4.5,8));
 let x=j===0?-.073*d:j>0?-sg*d*(j===1?.26:.35+.12*sin(phase)):side?-sg*(d*cam.tanH*cam.aspect+2.42*a.pickR+2.18):-sg*(drift*(d-4)/(travel+.071)+rnd(-1.55,1.55));
 let y=j===0?.004*d:j>0?d*(.155*cos(phase*1.6)+.02):rnd(-1.25,1.13);
 if(side)drift=Math.max(.29,abs(x)/(rail?24:16));
 if(!side&&j<0&&a.kind==='tree')x=sg*1.37;
 if(single){x=0;y=0}
 let p=relPt(x,y,d);
 if(a.kind==='tree'){p[1]=single?0:-.48;a.base=[p[0],p[2]]}
 a.alive=true;a.entry=false;a.step=0;a.phase=phase;a.j=j;a.hidden=0;a.path=[];a.home=p.slice();a.watch=0;a.shown=false;
 a.drift=a.kind==='tree'?[0,0,0]:relDir(sg*drift,.013,-.064);
 a.drift=v3.mul(a.drift,Math.hypot(drift,.064));
 if(j===0&&!single){a.drift[0]=-.075;a.drift[2]=rail?.017:-.031}
 if(single)a.drift=[.021,0,0];
 a.ori=sg;
 if(a.spawn)a.spawn(p,direction(a,0));else a.pos=p;
 cast.push(a)
}
function encounter(){
 let ids=site.shots[shot].split(' '),all=new Set(ids);
 if(site.dream)for(let k of songs[wrap(stamp()+1,15)].split(' ').slice(1))all.add(k);
 else for(let j of site.shots)for(let id of j.split(' '))all.add(id);
 let spare=site.dream||site.i===2?['fleur','dream-nacrelune','aile','velum','dream-astere','dream-spirale','dream-voile','graines','cor','dream-lampion','lumen']:['beroe','aequorea','crossota','aglanthe','botrynema','solmissus','halitrephes','bentho','stella','paraphyllina','pelagia','atolla','geryonia'];
 let pool=[...all,...spare.slice(serial%spare.length),...spare];
 if(rail&&!site.dream)pool=pool.filter(id=>!itinerary.has(id)||wrap(routeTime,annexe.duree)>itinerary.get(id)+60);
 let available=pool.find(id=>!memo[id]?.alive&&(!rail||id!==meeting(leg+1)));
 if(available)arrive(available)
}
function direct(dt){
 if(typeof compo!=='undefined'&&compo.on)compo.comp.maj(dt);
 if(rail){
  routeTime+=dt;
  let m=Math.floor(routeTime/ESCALE);
  if(m!==leg){
   leg=m;let {i,k}=legInfo(m);site=sites[i];shot=k;focused();
   if(m===rideEnd){rideStart=m;rideEnd+=route.length;if(!mode)toast("Fin de la traversée  ·  Nouveau départ")}
  }
  elapsed=routeTime-leg*ESCALE;
 }else if(!single){
  elapsed+=dt;
  let b=biome(cam.P[2]);
  if(b!==site.i){site=sites[b];shot=0;elapsed=0;focused(cam.follow)}
  if(elapsed>=shotLen()){shot=wrap(shot+1,site.shots.length);elapsed=0}
 }
 let progress=rail?elapsed/ESCALE:wrap(-cam.P[2]+10,AIR)/AIR;
 let nextSite=rail?legInfo(leg+1).i:wrap(site.i+1,8),ramp=site.ramp||[.44,1];
 let targetDepth=site.depth+(single?0:sstep(ramp[0],ramp[1],progress))*(sites[nextSite].depth-site.depth);
 dir.depth=ease(dir.depth,targetDepth-cam.P[1]*1.3,site.ramp?3.2:1.24,dt);
 let low=site.i===3?.025:site.dream?score[stamp()].light:1,t=elapsed;
 low=scenario(low,t,progress,dt);
 if(site.dream&&rail){
  let peak=score[stamp()].peak;
  let dip=sstep(peak-7,peak-2,t)*sstep(peak+9,peak+3,t);
  low*=1-.88*dip
 }
 live.t+=dt;if(rail)entrances(dt);
 if([1,2,4,6,11,14].includes(site.i))low*=1-.96*sstep(19,24,t)*(1-sstep(30,34,t));
 dir.lampAuto=ease(dir.lampAuto,(illumManual||single||manual)?1:low,1.16,dt);
 dir.sparkRate=site.dream||site.i===2?3.3:site.i===3?4:.67;
 if(!single){
  spawnClock-=dt;
  if(spawnClock<=0){
    let curated=rail&&!site.dream;
    if(cast.length<(curated?6:11))encounter();
    spawnClock=rail?(curated?11:7.2):5.7
  }
 }
 whales(dt);
 let best=0,target=null;
 for(let a of cast){
  a.step+=dt;
  let p=a.pos,u=a.step,f=a.phase;
  if(a.kind!=='tree'){
   if(a.spawn){a.ax=direction(a,u);a.fixBasis()}
   let kick=clamp(a.speed||0,0,.7)*(a.entry&&a.kind==='beroe'?.077:.25);
   for(let k=0;k<3;k++){
    let sway=k===0?.037*cos(f+.31*u):k===1?.045*sin(.23*u+f):.023*cos(.19*u+f);
    p[k]+=dt*(a.drift[k]+sway+(a.spawn?kick*a.ax[k]:0));
   }
   if(!single&&a!==cam.follow){
    // L'onde d'étrave détourne les nageurs qui croiseraient l'axe du hublot.
    let gap=v3.sub(p,cam.P),r=Math.min(2.1,.71+a.pickR*.66),away=1-sstep(r,2.03*r,v3.len(gap));
    let side=v3.dot(gap,cam.R);
    if(away>0)for(let k=0;k<3;k++)p[k]+=dt*away*cam.R[k]*(side>=0?1:-1)*(.39+.61*v3.len(velocity));
   }
   if(!rail&&!single)p[1]=Math.max(p[1],bed(p[0],p[2])+.5)
  }
  let s=project(p),d=v3.dist(cam.P,p),margin=(a.pickR*1.85+.9)/(Math.max(.15,s?.[2]||0)*cam.tanH*2);
  let reach=a instanceof Gel?Math.max(a.W*(a.sp.tentLen||0),a.W*(a.sp.armLen||0),a.W*1.6):a.id==='atolla'?6.6:a.pickR*2.35;
  let gap=v3.sub(p,cam.P),ahead=v3.dot(gap,cam.F);
  let on=(s&&abs(s[0]-.5)<.51+margin/cam.aspect&&abs(s[1]-.5)<.51+margin)||
   (ahead>-reach&&abs(v3.dot(gap,cam.R))<Math.max(0,ahead)*cam.tanH*cam.aspect+1.4*reach&&abs(v3.dot(gap,cam.U))<Math.max(0,ahead)*cam.tanH+1.2*reach);
  a.hidden=on?0:a.hidden+dt;
  if(a!==cam.follow&&!single&&(d>32||a.hidden>6&&u>(a.entry?38:14))){a.alive=false;continue}
  let alpha=1-sstep(8.5,20.5,d);
  a.vis=single||cam.follow===a?1:alpha;
  a.draw=a.vis>.001&&!!on;
  if(a.draw||a===cam.follow){
   let slow=cheapPass()&&a!==cam.follow&&d>8.6;
   if(slow&&a.shown&&a.watch+dt<.048)a.watch+=dt;
   else {a.update(Math.min(.14,a.watch+dt));a.watch=0}
   a.shown=true
  }
  else if((a.watch+=dt)>.18){a.shown=false;skipUpload=true;a.update(a.watch);skipUpload=false;a.watch=0}
  if(!single&&a.draw&&Math.floor((u+f)/13)!==Math.floor((u+f-dt)/13))a.stim();
  if(a.draw&&a.vis>.11&&s&&Math.max(abs(s[0]-.5),abs(s[1]-.5))<.48){
   let score=a.vis*a.pickR/(d*(1+4*Math.hypot(s[0]-.5,s[1]-.5)));
   if(a===nearby)score*=1.33;
   if(score>best){best=score;target=a}
  }
 }
 cast=cast.filter(a=>a.alive);
 if(target!==nearby){nearby=target;if(!cam.follow)focused()}
 if(site.dream&&!single)shoal.update(dt);gardensAlong();fish.update(dt)
}
// Scénarios des escales : la descente (le jour s'éteint, les phares s'allument) et le noir habité (compte à rebours, œil qui s'habitue,
// plancton du sillage, siphonophore, alarme de l'Atolla). Rend le niveau des phares ; appelle les contrats de R (DECOR.exposition) et de F (FAUNE.sillage).
let compteA=0,noirTir=0,noirT0=-1;
function appelDe(o,f,...a){try{if(typeof o!=='undefined'&&o&&o[f])o[f](...a)}catch(e){console.error(e.stack)}}
function compte(n,texte){const e=$('count');if(!e)return;if(n<=0){if(compteA){e.className='';compteA=0}return}
 if(compteA!==n){compteA=n;e.innerHTML='<b>'+n+'</b><span>'+texte+'</span>';e.className='';void e.offsetWidth;e.className='on'}}
function scenario(low,t,progress,dt){
 let sill=null,expo=1;
 if(site.i===3&&!single){
  // Le noir habité : sur le rail, le scénario dure l'escale (64 s) et les phares reviennent à la fin ; en plongée libre, on arrive, le compte à rebours
  // part, puis les phares restent éteints.
  let tt=rail?t:(noirT0<0?(noirT0=time,0):time-noirT0),fin=rail?sstep(56,63.5,t):0;
  if(tt<8.5){low=1;compte(tt>=4?Math.ceil(8.5-tt):0,'Les phares s’éteignent')}
  else{compte(0);low=.02+.98*fin;expo=1-.85*sstep(8.5,10,tt)*(1-sstep(11,31,tt))}
  sill=sstep(9,22,tt)*(1-(rail?sstep(57,63,t):0));
  if(tt<4)noirTir=0;
  if(tt>=8.5&&noirTir<1){noirTir=1;sparkBurst(.9)}
  if(tt>=33&&noirTir<2){noirTir=2;let a=typeof memo!=='undefined'&&memo.sipho;if(a&&a.alive)a.stim()}
  if(tt>=52&&noirTir<3){noirTir=3;let a=typeof memo!=='undefined'&&memo.atolla;if(a&&a.alive){a.stim();answer()}}
 }else{
  noirTir=0;noirT0=-1;if(compteA)compte(0);
  if(site.i===3){sill=1}   // la fiche d'une espèce vue de près dans le noir habité
  else if(site.i===10&&rail&&!single)low=sstep(.3,.85,progress);
 }
 appelDe(typeof DECOR!=='undefined'?DECOR:null,'exposition',expo);
 appelDe(typeof FAUNE!=='undefined'?FAUNE:null,'sillage',sill);
 return low
}
// Une pluie de lueurs sur tout le champ (le plancton s'allume d'un coup quand on éteint).
function sparkBurst(a){for(let n=0;n<26;n++){let d=rnd(2.2,12),w=d*cam.tanH*1.1;spark(rayPoint(innerWidth*rnd(.1,.9),innerHeight*rnd(.15,.85),d),1+(Math.random()<.4?rnd(2,5)|0:0),.1)}}
function stageZ(){return -pathAt(leg*64+32)}
glowHooks.push(()=>{
 if(rail)return;
 for(let {buds,plumes} of chunks.values()){
  for(let [x,y,z,r,g,b] of buds){
   if(abs(x-cam.P[0])+abs(z-cam.P[2])>14)continue;
   pushGlow(x,y,z,r,g,b,(.11+.1*sin(time*1.6+x+z+y))*(psy+.26),.028)
  }
  for(let [x,y,z,b] of plumes){
   if(abs(x-cam.P[0])+abs(z-cam.P[2])>19)continue;
   for(let k=0;k<38;k++){
    let u=wrap(time*.126+k/38,1),w=.11+.48*u;
    pushGlow(x+.52*u+w*sin(k*7.31+time*.55),y+u*5,z+w*cos(k*8+u),b===6?-1:.35,.49,.59,(1-u)*(b===6?.37:.097),.23+.72*u)
   }
  }
 }
})
// Les filets d'air quittent les deux flancs et restent dans le repère de l'eau.
const foam=[];let foamBudget=0;
glowHooks.push(dt=>{
 const thrust=Math.min(1,v3.len(velocity)+abs(turn));
 foamBudget+=dt*(.36+1.74*thrust);
 if(foamBudget>=1){
  foamBudget-=1;let side=Math.random()<.5?-1:1;
  let pivot=rayPoint(innerWidth*(.5+side*rnd(.25,.43)),innerHeight*1.04,rnd(1.7,3.8));
  for(let n=0;n<2+Math.floor(thrust*4);n++){
   foam.push({p:v3.add(pivot,[rnd(-.06,.06),rnd(-.22,.03),rnd(-.06,.06)]),age:0,f:rnd(0,6.28),s:rnd(.005,.017),rise:rnd(.17,.37)})
  }
 }
 for(let i=foam.length-1;i>=0;i--){
  let a=foam[i],p=a.p,u=a.age+=dt;if(u>8){foam.splice(i,1);continue}
  p[0]+=dt*(.022+.063*sin(u*3.1+a.f));p[1]+=dt*a.rise;p[2]+=dt*.037*cos(u*1.83+a.f);
  pushGlow(...p,.58,.81,1,(.045+.68*lampEff)*sstep(0,.7,u)*sstep(8,5,u),-a.s)
 }
});
let ringStart=-100,impulse=null;
function sonar(){ringOrigin=cam.P.slice();ringStart=time;ping(698,.07);setTimeout(()=>ping(349,.033),480);for(const a of cast)if(a.data.fiction)a.stim();}
function stimulate(a){a.stim();spark(a.pos,18,.24,a.data.glow);impulse={t:time,p:a.pos.slice()};ping(a.data.fiction?523:311,.037);}
glowHooks.push(dt=>{
 const t=time,stage=stamp(),long=site.dream;
 for(let a of cast){
  if(!a.draw)continue;if(a.stars)for(let q of a.stars)pushGlow(q[0],q[1],q[2],q[3],q[4],q[5],q[6]*a.vis,q[7]);
  if(a.kind==='heart'){
   for(let j=0;j<3;j++)for(let k=0;k<95;k++){
    const u=((t*.15+j/3)%1),an=TAU*k/95,r=.62+u*1.8;
    pushGlow(a.pos[0]+r*cos(an),a.pos[1]+r*.52*sin(an),a.pos[2]+r*.6*sin(an),1,.43,.28,(1-u)*a.vis,.018);
   }
  }
 }
 if(single||!long&&site.i!==3)return;
 let density=long?390:170;
 let tide=rail?(long?sstep(0,7,(stage*64+elapsed))*sstep(960,952,(stage*64+elapsed)):sstep(0,7,elapsed)*sstep(64,57,elapsed)):1;
 let ph=t*.21+runSeed,arm=2.1;
 for(let k=0;k<density;k++){
  let u=(k*.618033989)%1,cycle=(k*.381966+1.7+t*.014*(1+.25*sin(k*2)))%1;
  let d=1.2+16*wrap(k*.12779+cam.P[2]/16,1),r=(3.8+5.9*wrap(k*.28531,1))*(.13+.54*u),a=k*2.39996+.12*t+cycle*arm;
  let x=r*cos(a),y=6.9*(cycle-.48)*.85+.22*sin(ph+2*u),z=cam.P[2]-d+sin(t*.19+a)*.34;
  if(long){x+=.43*cos(y*3.-t*.32);y+=.19*sin(t*.42+x*2.4);}
  if(impulse&&time-impulse.t<3){
   let dx=x-impulse.p[0],dy=y-impulse.p[1],f=sin(PI*(time-impulse.t)/3)*Math.exp(-1.6*(dx*dx+dy*dy));x+=dx*f;y+=dy*f;
  }
  let hot=sin(k*.71+t*.62),fade=sin(cycle*PI)*sstep(1.3,3,d)*sstep(17,11,d),sparkle=pow(.5+.5*sin(2*t+k*.47+5*y),5);
  pushGlow(x,y,z,long?.57+.43*hot:.23,.65+.32*hot*hot,.69-.31*hot,fade*tide*(.21+sparkle),.005+.021*u*u);
 }
 if(long&&!single&&[3,6,12].includes(stage)){
  let f=elapsed%64/64;
  for(let k=0;k<240;k++){
   let u=k/240,tip=f*2.1-.55-u*.39,r=.08+.37*u,th=ph+u*29+stage;
   let x=8*tip-3.1,y=.66*sin(5*tip+stage)+r*cos(th),z=stageZ()-6+.83*sin(tip*4)+r*sin(th);
   if(stage%3===0){x+=.5*cos(31*u+ph);y+=.42*cos(x*.95+ph)}
   if(stage%3===2){x=2.1*sin(6.28*tip)+r*cos(th);y=5*(tip-.45)+r*sin(th)}
   pushGlow(x,y,z,.65+.35*sin(stage),.82,.83+.17*cos(stage),1.07*(1-u)*sstep(0,.08,f)*sstep(1,.93,f),.016+.014*(1-u));
  }
 }
});

glowHooks.push(()=>{if(fish.show)for(let q of fish.halo)pushGlow(...q)});

// La chorégraphie du pic d'un jardin (partition) : une figure m, au temps t, d'intensité w, entre deux couleurs, autour du point (x0, Y, Z).
function choreo(){
 if(live.on)liveFigures();
 if(!site.dream||single||!rail||live.on)return;
 let m=stamp(),t=elapsed,s=score[m],w=sstep(s.peak-17,s.peak-4,t)*sstep(Math.min(63,s.peak+19),s.peak+5,t);
 if(!w||m===10)return;
 figure(m,t,w,s.a,s.b,.34*cos(leg*2.7),.25*sin(leg*1.6),-pathAt(leg*64+s.peak)-5.8)
}
// Les figures jouées en direct par la régie (abysses-regie.js) : chacune devant le hublot, à son niveau.
const live={on:false,etat:null,info:{general:1,noir:false,groupes:{}},t:0};
function liveFigures(){
 let fs=live.etat&&live.etat.figures;if(!fs)return;
 for(let f of fs){
  if(!(f.niveau>.01))continue;
  if(f.fig===10)lunes(f.niveau,live.t,cam.P[2]-5.2);
  else figure(f.fig,live.t,f.niveau,f.a,f.b,0,0,cam.P[2]-6.2,3,1.8)
 }
}
function figure(m,t,w,ca,cb,x0,Y,Z,gain=1,taille=1){
 let s=score[m];
 let n=cheapPass()?290:540;
 for(let k=0;k<n;k++){
  let u=(k+.5)/n,a=k*2.399963,phase=t*.33+k%3*TAU/3,r=sqrt(u),j=k%s.n,v=wrap(u+t*.018,1),ang=j*TAU/s.n;
  let x=0,y=0,z=0;
  let intensity=.43+.53*pow(.5+.5*cos(k*8.74+.94*t),4);
  switch(m){
   case 0:{
    let l=2.3*r*(.61+.28*cos(a*7+t*.27));
    x=l*cos(a-.11*t);y=l*sin(a-.11*t);z=.52*sin(PI*u)+.31*cos(7*a+.27*t);break
   }
   case 1:case 12:{
    let b=ang+v*1.45+.19*t,range=1.1+1.5*sin(PI*v);
    x=cos(b)*range+.23*cos(21*v+ang);z=sin(b)*range;y=(v-.5)*5;
    intensity*=sin(PI*v);break
   }
   case 2:case 4:case 9:{
    let ly=u*6.28,fl=.87*sin(ly+t*.57);
    x=(u-.5)*8;y=sin(ly*1.35-t*.44+ang)+.25*sin(6*ly+phase*.6)+fl*.29;z=cos(ly*1.35-t*.44+ang)*1.25;
    intensity*=sin(PI*u);break
   }
   case 3:case 7:case 11:{
    let b=ang+.1*t+v*2.;x=(2.3+.41*sin(11*v))*.98*cos(b);
    y=4.2*(.5-v)+.23*cos(phase);z=sin(b)*1.86;
    intensity*=sin(PI*v)*(.64+.36*sin(18*v-t));break
   }
   case 5:case 6:case 8:{
    let q=a+.13*t,dist=2.3*u;
    if(m===8)dist=1.5+.72*sin(.93*t+u*5);
    x=dist*cos(q);y=.58*dist*sin(q)+.45*sin(q*s.n-t*.35);z=dist*.69*sin(q)+.26*cos(t+u*12);break
   }
   case 13:case 14:{
    let q=ang+sin(7*u+t*.41)*.3+t*.19;
    x=cos(q)*(1.2+u*2.4);y=sin(q)*(1.+u*1.7);z=(u-.5)*6;
    intensity*=sin(PI*u);break
   }
  }
  let col=v3.lerp(ca,cb,.5+.48*sin(ang+t*.39+u*8));
  pushGlow(x0+x,Y+y,Z+z,...col,intensity*w*gain,(.008+.021*pow(.5+.5*sin(a),4))*taille)
 }
}
glowHooks.push(choreo);

function entrances(dt){
 let u=wrap(routeTime,annexe.duree);
 for(let i=0;i<appointments.length;i++){
  const [beat,id]=appointments[i],open=beat-32;
  if(u>=open&&u-dt<open)sendGuest(id,leg+(i%2),routeTime-u+beat,i)
 }
 let index=wrap(leg,route.length);
 if(index>=annexe.reel&&elapsed>=57&&elapsed-dt<57){let g=meeting(leg+1);if(g)sendGuest(g,leg+1,(leg+1)*ESCALE+25,leg+1)}
}
function meeting(index){
 let info=legInfo(index),ids=sites[info.i].shots[info.k].split(' ');
 return known(ids[0])||ids[1]
}
function sendGuest(id,index,arrival,seat){
 id=known(id);if(!id)return;
 if(memo[id]?.alive)return;
 let a=actor(id),side=seat%2?1:-1,d=a.guide,delay=32;
 let D=clamp(1.06*d,a.kind==='beroe'?3.57:4.2,8.35),centreZ=-pathAt(arrival)-D;
 let w=Math.min(24,Math.max(6.6,(D+3.6)*cam.tanH*cam.aspect+2.2*a.pickR+1.74));
 let y=.33*sin(3.43*seat)+(id==='stygiomedusa'?.49:a.kind==='beroe'?-.36:a.spawn?-.37:0);
 let p=[-w*side,y,centreZ];
 a.step=0;a.path=[];a.phase=1.75*seat;a.entry=true;a.alive=true;a.hidden=0;a.watch=0;a.shown=false;a.ori=side;
 a.home=p.slice();a.drift=[side*w/delay,-.013*sin(seat)-(a.spawn?.012:0),.012];
 if(a.spawn)a.spawn(p,direction(a,0));else a.pos=p;
 cast.push(a)
}

function gardensAlong(){
 liveKelp=[];
 if(!rail)return;
 let origin=Math.floor(-cam.P[2]/4);
 for(let m=origin;m<origin+4;m++){
  let f=kelp[wrap(m,4)],z=-4*m-2,info=legInfo(Math.floor((-z-4.1)/6.784));
  if(!sites[info.i].dream)continue;
  f.pos=[0,-2.46+.33*sin(m),z];f.seed=m*1.41;f.amber=info.i===9;
  f.vis=1-sstep(9.4,13.3,cam.P[2]-z);
  if(f.vis<.002||cam.P[2]-z<.38)continue;
  f.update();liveKelp.push(f)
 }
}
glowHooks.push(()=>{for(let a of liveKelp)for(let q of a.halo)pushGlow(q[0],q[1],q[2],q[3],q[4],q[5],q[6]*a.vis,q[7])});

glowHooks.push(()=>{if(site.dream&&!single&&stamp()%3!==1)for(let q of shoal.halo)pushGlow(...q)});
// La couronne de sept lunes : intensité f, temps t, profondeur du centre z0.
function lunes(f,t,z0){
   for(let k=0;k<7;k++){
    let a=k*TAU/7+t*.18,r=1.38+.25*cos(t*.3),z=z0+.63*sin(a+.37*t);
    let x=r*cos(a),y=.71*r*sin(a),p=.5+.5*cos(t*1.63-k*.9);
    for(let i=0;i<78;i++){
     let u=i/77,l=u*TAU,rr=.025+(.08+.041*p)*pow(sin(l*.5),.44),an=i*2.39996+t*.61;
     pushGlow(x+rr*cos(an),y+rr*sin(an),z+.23*(u-.5),1-.76*k/7,.57+.31*p,.26+.74*k/7,(.34+p)*f,.023);
    }
    for(let i=0;i<44;i++){
     let u=i/44,th=a-u*.49;
     pushGlow(r*cos(th),.71*r*sin(th),z+.04*u*sin(i*.6+t),.37,.68,1,.6*f*(1-u),.021)
    }
   }
}
// Couronne de sept lunes et reprise de leur motif dans le dernier tableau.
glowHooks.push(()=>{
 if(!site.dream||single)return;
 const j=stamp(),t=elapsed;
 if(impulse&&time-impulse.t<3.25){
   let p=impulse.p,f=(time-impulse.t)/3.25;
   for(let i=0;i<87;i++){
    let a=TAU*i/87,r=(.065+1.6*f)*(1+.046*sin(8*a+time*3));
    pushGlow(p[0]+r*cos(a),p[1]+r*sin(a),p[2]-.11*sin(a*7),.26,.84,1,1.1*(1-f)**2,.022)
   }
 }
 if(j===10||j===14){
   let f=sstep(0,12,t)*(1-sstep(53,64,t));
   if(j===14)f=sstep(20,46,t)*(1-sstep(60,64,t));
   lunes(f,t,stageZ()-4.5)
 }
 if(j===14){
  let intensity=sstep(28,57,t)*(1-sstep(60,64,t));
  for(let k=0;k<650;k++){
   let f=k/650,a=TAU*13*f+t*.38,r=1.82*sqrt(f),b=.45*sin(a*6+t);
   pushGlow(r*cos(a),r*sin(a)*.67,stageZ()-4.2+.65*cos(a+t*.35),.72+b*.6,.72-.5*b,.99,intensity*(1-f*.47),.019);
  }
 }
});
