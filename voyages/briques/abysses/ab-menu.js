/* Abysses · les menus communs (../menu). Les actions sont celles de abysses-interface.js ; ici leur place. Tableau « ancien → nouveau » : NOTES.md. */
'use strict';
(function(){
 MENU.icone('sonar','<circle cx="12" cy="12" r="2"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>');
 MENU.icone('phares','<path d="M4 7q-4 5 0 10h6V7zM13 8l8-3M13 12h9M13 16l8 3"/>');
 MENU.icone('viser','<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>');
 MENU.icone('manche','<path d="M9 21L3 6q-1-3 2-3l14 8-7 2-3 8zM13 16l3 4"/>');
 MENU.icone('hublot','<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>');
 MENU.icone('meduse','<path d="M4 11a8 8 0 0 1 16 0q-8 3-16 0zM7 13q2 3 0 7M12 14v7M17 13q-2 3 0 7"/>');
 MENU.icone('voyage','<circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="6" r="2.2"/><path d="M7.2 18q5 0 5-6t4.6-6"/>');

 const pret=()=>!accueil;   // la plongée a commencé (start) : avant, elle écraserait la scène demandée
 const libre=()=>!live.on&&!compo.on;
 const qui=()=>cam.follow||nearby||cast[0];
 const piloteActif=()=>manual&&!rail&&!single;

 const action=(id,nom,icone,faire,plus)=>Object.assign({id,nom,icone,type:'action',faire},plus);
 const sonarEl=action('sonar','Sonar','sonar',sonarPing);
 const pharesEl={id:'phares',nom:'Phares',icone:'phares',type:'bascule',lire:()=>lampEff>.06,ecrire:toggleLamp};
 const viserEl={id:'viser',nom:'Viser',icone:'viser',type:'bascule',lire:()=>SUB.aim,ecrire:viser};
 const ficheEl=action('fiche','Qui est-ce ?','meduse',()=>{const a=qui();if(a)detail(a.data)},{visible:()=>!!qui()});
 const vueEl={id:'vue',nom:'Vue',icone:'hublot',type:'choix',choix:[{id:0,nom:'Cockpit'},{id:1,nom:'Instruments discrets'},{id:2,nom:'Hublot seul'}],lire:()=>mode,ecrire:display};
 function bas(){
  if(!pret())return [];
  if(compo.on)return [action('fermer-voyage','Fermer mon voyage','fermer',()=>monVoyage(false)),sonarEl];
  if(live.on)return [action('fermer-regie','Fermer la régie','fermer',()=>spectacle(false)),sonarEl,pharesEl];
  const reprendre=action('reprendre','Reprendre la plongée','reprendre',resume);
  if(single)return [reprendre,ficheEl,pharesEl,viserEl,vueEl];
  if(cam.follow)return [reprendre,ficheEl,sonarEl,pharesEl,viserEl,vueEl];
  const piloter_={id:'piloter',nom:()=>(rail?'Explorer ici':piloteActif()?'Rendre la main':'Piloter'),icone:'manche',type:'bascule',lire:piloteActif,ecrire:piloter};
  return [piloter_,sonarEl,pharesEl,viserEl,ficheEl,vueEl];
 }
 const gauche=[
  action('fiches','Fiches','fiches',()=>{if(panelMode==='atlas')closePanel();else atlas()}),
  action('voyage','Voyage','voyage',()=>{if(panelMode==='map')closePanel();else map()}),
  action('spectacle','Spectacle','spectacle',()=>{closePanel();if(compo.on)monVoyage(false);spectacle()},{actif:()=>live.on}),
  action('expert','Poste de bord','expert',()=>{if(panelMode==='pilot')closePanel();else pilot()}),
  action('aide','Guide','aide',()=>{if(panelMode==='help')closePanel();else guide()})
 ];

 /* le temps : dans la traversée, celui du voyage ; ailleurs, le temps passé dans le lieu */
 let secondes=0,ici='';
 const scene=()=>(!pret()?null:site.dream?'songes':'l'+site.i);
 setInterval(()=>{const s=scene();if(s!==ici){ici=s;secondes=0}else if(!document.hidden&&!paused)secondes++},1000);
 const surRail=()=>pret()&&rail&&!single&&!compo.on;
 const temps={
  pause:{lire:()=>paused,ecrire:v=>{if(paused!==v)togglePause()}},
  vitesse:{choix:[.25,.5,1,1.5,2],lire:()=>speed,ecrire:v=>{speed=v}},
  suivant:{faire:()=>next(1),visible:()=>pret()&&libre()},
  precedent:{faire:()=>next(-1),visible:()=>pret()&&libre()},
  avancer:{faire:()=>sauter(15),visible:surRail},
  reculer:{faire:()=>sauter(-15),visible:surRail},
  chrono:()=>(surRail()?Math.max(0,routeTime-rideStart*ESCALE):secondes),
  heure:()=>(surRail()?'/ '+fmt((rideEnd-rideStart)*ESCALE):'')
 };

 function aller(id){
  if(!pret()){setTimeout(()=>aller(id),300);return}
  if(compo.on)monVoyage(false);
  if(live.on)spectacle(false);
  closePanel();N.fermerFeuille();
  if(id==='songes')songe();
  else{
   const i=+id.slice(1);
   if(i<8){illumManual=false;lampU=1;queueSite(i)}
   else{
    /* un voyage composé peut avoir retiré cette escale : la traversée d'origine revient, sans effacer le voyage gardé */
    if(legOf(i)<0)appliquerRoute(routeDefaut().map(resolu).filter(e=>e.s!==undefined),false);
    board(legOf(i))
   }
  }
  resize();render();hud(true);N.rafraichir()
 }

 const curseur=(id,nom,max,lire,ecrire)=>({id,nom,type:'curseur',min:0,max,pas:.05,lire,ecrire,texte:x=>Math.round(x*100)+' %'});
 const N=MENU.creer({
  module:'abysses',nom:'Les abysses',icone:'meduse',
  peau:{matiere:'verre',accent:'#87efec',fond:'#071e2b',trait:'#eafcfc'},
  vue:{
   zoom:f=>{if(cam.follow)cam.distGoal=clamp(cam.distGoal/f,cam.follow.minD,cam.follow.maxD);else cam.zoomGoal=clamp(cam.zoomGoal*f,1,2.4)},
   recentrer,
   photo:()=>new Promise(ok=>{render();canvas.toBlob(ok,'image/png')}),
   oeil:cache=>{$('hud').style.visibility=cache?'hidden':''}
  },
  son:{
   muet:{lire:()=>!sndOn,ecrire:v=>{if(v===sndOn)toggleSound()}},
   volume:{lire:()=>vol,ecrire:v=>{vol=v;if(AC&&sndOn&&!paused)master.gain.setTargetAtTime(vol,AC.currentTime,.08)}}
  },
  temps,
  reglages:[
   {id:'finesse',nom:'Finesse du rendu',type:'choix',choix:[{id:'auto',nom:'Auto'},{id:'eco',nom:'Éco'},{id:'fine',nom:'Fin'},{id:'hd',nom:'Très fin'}],lire:()=>quality,ecrire:finesse},
   curseur('eau','Diffusion et ondulations',1.6,()=>scatter,v=>{scatter=v}),
   curseur('neige','Neige marine',1,()=>snowAmount,v=>{snowAmount=v}),
   curseur('halo','Halo des organismes',1.8,()=>bloom,v=>{bloom=v}),
   action('origine-reglages','Réglages d’origine','reprendre',()=>{reglagesOrigine();N.fermerFeuille()})
  ],
  gauche,bas,scene,aller
 });

 /* « Images » des réglages généraux */
 let impose=MENU.general.lire().qualite;
 if(impose==='eco'){quality='eco';rs=.62}else if(impose==='beau'){quality='hd';rs=Math.max(1.5,DPR)}
 MENU.sur('general',v=>{if(v.qualite===impose||!pret())return;impose=v.qualite;finesse(impose==='eco'?'eco':impose==='beau'?'hd':'auto')});
})();
