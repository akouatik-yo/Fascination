// Abysses — la régie « Spectacle des songes » : la brique générique voyages/briques/regie/ (regie.js, etats.js) posée sur le voyage.
// Quinze pads = les quinze figures des jardins, chacune avec sa palette ; cinq pads d'action (sonar, pluie d'étincelles, appel d'une créature,
// jardin suivant ou précédent) ; le niveau général règle les phares, le noir général les éteint (les figures brillent seules) ;
// la Prise garde ce qu'on joue et devient un programme du compositeur (abysses-voyage-compose.js : « Retoucher la prise »).
// Dépend de : ../regie/etats.js et regie.js, abysses-voyage.js (live, figure, sendGuest), abysses-interface.js (toast, panel…).
'use strict';

const show={regie:null,feuille:null,prise:null};
const regleSpectacle={figures:{type:'collection',id:'id',opacite:'niveau'},lumiere:'niveau'};
const etatFigure=m=>{const s=score[m];return {figures:[{id:'f'+m,fig:m,niveau:1,a:s.a.slice(),b:s.b.slice()}],lumiere:s.light}};
const css8=c=>'#'+c.map(v=>Math.round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('');
function padsSpectacle(){
 const l=gardens.map((nom,m)=>({id:'f'+m,nom,couleur:css8(score[m].a),sous:'figure '+(m+1),etat:()=>etatFigure(m)}));
 const pluie=()=>{const s=score[Math.max(0,Math.min(14,live.etat&&live.etat.figures&&live.etat.figures[0]?live.etat.figures[0].fig:0))];
  for(let n=0;n<90;n++){const d=rnd(2.4,11);spark(rayPoint(innerWidth*rnd(.05,.95),innerHeight*rnd(.08,.8),d),1,.05,v3.lerp(s.a,s.b,Math.random()))}};
 l.push({id:'a-sonar',nom:'Sonar',couleur:'#7fe3ff',declencher:()=>{sonar();$('ring').className='';void $('ring').offsetWidth;$('ring').className='pulse'}});
 l.push({id:'a-pluie',nom:'Pluie d’étincelles',couleur:'#ffd27a',declencher:pluie});
 l.push({id:'a-appel',nom:'Appel d’une créature',couleur:'#ff9bd6',declencher:()=>{encounter();toast('Une créature s’approche')}});
 l.push({id:'a-avant',nom:'Jardin suivant',couleur:'#9fd4ff',declencher:()=>board(wrap(leg+1,route.length))});
 l.push({id:'a-arriere',nom:'Jardin précédent',couleur:'#9fd4ff',declencher:()=>board(wrap(leg-1,route.length))});
 return l;
}
function appliquerSpectacle(etat,info){
 live.etat=etat;live.info=info;
 // Le niveau général est celui des phares ; le noir général les éteint.
 illumManual=true;dir.lampAuto=1;
 lampU=info.noir?0:clamp(info.general*(typeof etat.lumiere==='number'?etat.lumiere:1),0,1);
 $('lamp').classList.toggle('on',lampU>.06)
}
function creerRegie(){
 if(show.regie)return;
 const f=document.createElement('section');f.id='show';f.setAttribute('aria-label','Spectacle des songes');
 f.innerHTML='<div id="showHead"><b>Spectacle des songes</b><button id="showPhoto" aria-label="Photo du hublot"></button><button id="showClose" aria-label="Fermer la régie"></button></div><div id="showBody"></div><div id="showFoot"></div>';
 document.body.append(f);show.feuille=f;
 $('showPhoto').innerHTML=icon('photo');$('showClose').innerHTML=icon('close');
 $('showPhoto').onclick=photographier;$('showClose').onclick=()=>spectacle(false);
 show.regie=REGIE.creer({
  hote:$('showBody'),etats:padsSpectacle,capturer:()=>live.etat||{figures:[],lumiere:1},appliquer:appliquerSpectacle,regles:regleSpectacle,
  cle:'voyages-abysses',clavier:true,midi:true,continu:false,
  surPrise(p){
   show.prise=p;
   $('showFoot').innerHTML='<span>Prise enregistrée · '+p.elements.length+' gestes · '+fmt(p.duree)+'</span><button id="showRetouche" class="cta">Retoucher la prise</button>';
   $('showRetouche').onclick=()=>{spectacle(false);monVoyage(p)}
  }
 });
 window.__regie=show.regie;
}
// Ouvre (ou ferme, avec false) la régie. Elle se joue sur les jardins : on y arrive depuis la traversée, au premier songe.
function spectacle(on=!live.on){
 if(on===live.on)return;
 if(on){
  closePanel();creerRegie();
  if(!rail||!site.dream){holdSite=false;speed=1;board(Math.max(0,annexe.songe))}
  live.on=true;live.etat=live.etat||{figures:[],lumiere:1};
  document.body.classList.add('show-on');show.regie.activer(true);show.regie.actualiser();
  toast('Touche un pad : la figure et ses couleurs viennent devant le hublot');
 }else{
  live.on=false;document.body.classList.remove('show-on');if(show.regie)show.regie.activer(false);
  illumManual=false;lampU=1;live.etat=null;pads()
 }
 resize()
}
