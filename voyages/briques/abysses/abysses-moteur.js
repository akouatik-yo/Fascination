// Abysses — moteur : état de la boucle (broken, last, avg, ns, check, stable, showFPS), image (step, frame), démarrage (start),
// paramètre d'adresse ?scene=… et lancement une fois les décors décodés. Dernier script exécuté.
// Dépend de : tous les fichiers précédents.
'use strict';

let broken=false,last=0,avg=0,ns=0,check=0,stable=0,lent=0,showFPS=0;

function step(raw){
 if(raw<=0||document.hidden||broken)return;
 // temps réel jusqu'à 0,45 s par image : au-delà de 0,14 s, l'intervalle est joué en plusieurs pas, puis dessiné une fois
 const tout=Math.min(.45,raw),pas=Math.ceil(tout/.14-1e-6),dt=tout/pas*speed;
 if(!paused){
  if(raw<3){avg+=Math.min(.4,raw);ns++}
  if(avg>2){showFPS=ns/avg;
   if(quality==='auto'){
    if(showFPS<23.5){if(++lent>=2||showFPS<15){rs=Math.max(RSMIN,rs*.83);stable=lent=0}}
    else if((lent=0,showFPS>40)&&++stable>=2){rs=Math.min(rsCap,rs*1.1);stable=0}
   }avg=0;ns=0;
  }
  for(let i=0;i<pas;i++){
   time+=dt;clock+=dt;
   direct(dt);lampUs=ease(lampUs,lampU,3,dt);lampEff=lampUs*dir.lampAuto;
   camUpdate(dt);snowUpdate(dt);glowsUpdate(dt);
  }
  music();
 }
 render();hud(false);
}
function frame(now){
 let raw=(now-last)/1000;
 if(!broken)requestAnimationFrame(frame);
 if(quality==='eco'&&raw<.031)return;
 last=now;
 if(paused&&T.scene?.w===canvas.width&&Math.abs(cam.aspect-innerWidth/innerHeight)<.01)return;
 try{resize();step(raw)}catch(e){console.error(e.stack);broken=true;fail('Une erreur a interrompu la plongée. '+e.message)}
}
const params=new URLSearchParams(location.search);
function start(){
 resize();const n=({dream:8,lantern:9,atolla:4,prism:2,beroe:1,smoker:6,vent:6,lostcity:5,sediment:7,dark:3})[params.get('scene')]||0;
 install(n);step(.016);last=performance.now();requestAnimationFrame(frame);
}
// image en data: → Blob, pour que le décodage se fasse hors du fil principal
const octets=url=>{if(!url.startsWith('data:'))return null;const i=url.indexOf(','),s=atob(url.slice(i+1)),d=new Uint8Array(s.length);for(let k=0;k<s.length;k++)d[k]=s.charCodeAt(k);return new Blob([d],{type:url.slice(5,url.indexOf(';'))})};
// quelques images laissées à la carte pour compiler, et les tableaux du départ mis en image prête à envoyer
const souffler=n=>new Promise(ok=>{const t=()=>n--?requestAnimationFrame(t):ok();t();});
Promise.all(Object.values(pictures).map(img=>img.decode())).then(()=>Promise.all(['surface','canyon','reef'].filter(k=>pictures[k]).map(k=>createImageBitmap(octets(pictures[k].src)||pictures[k],{premultiplyAlpha:'none'}).then(b=>{inkPret[k]=b}).catch(()=>{})))).then(()=>souffler(3)).then(start).catch(e=>{console.error(e.stack);fail(String(e))});
