// Abysses — « Mon voyage » : la traversée devient un programme du compositeur générique (voyages/briques/artifice/compositeur.js).
// Deux pistes : les escales (64 s chacune, bout à bout : on les réordonne, on en retire, on en ajoute) et les rendez-vous (une espèce qui s'annonce :
// elle entre hors du hublot 32 s avant son passage, qu'on place sur la frise). La prise de la régie (abysses-regie.js) s'ajoute sur ses propres pistes.
// « Embarquer » met ce programme à la place de la traversée d'origine (gardé en local) ; la musique de l'appareil (son/musiques.js) vient du menu du compositeur.
// Dépend de : abysses-itineraire.js (route, planifier), abysses-voyage.js (install, live), abysses-regie.js (show, creerRegie), compositeur.js.
'use strict';

const compo={comp:null,feuille:null,on:false,gardeId:0,ignorer:false,enPause:false};
const CLE_ROUTE='voyages-abysses:route';
// Un rendez-vous dure 40 s : il entre 32 s avant son passage (le repère) et s'éloigne après.
const RDV_AVANT=32,RDV_DUREE=40;
const nomEscale=d=>{const sp=sites[d.i];return sp.dream?gardens[(d.i===9?7:0)+d.k]:sp.name};
const nomEspece=id=>(byId[id]&&byId[id].fr)||id;
const pisteEscales={id:'escales',nom:'Escales',court:'Esc.'},pisteRdv={id:'rdv',nom:'Rendez-vous',court:'RDV'};
const TYPES_REGIE=['etat','courbe','coupe','noir','action'];

// ───── la route et le programme, dans les deux sens ─────
function programmeDeRoute(titre){
 let id=1,elements=[];
 route.forEach((e,j)=>{
  elements.push({id:id++,t:j*ESCALE,piste:'escales',ancre:'debut',d:{type:'escale',s:e.s,i:e.i,k:e.k}});
  for(const [t,esp] of e.rdv||[])elements.push({id:id++,t:j*ESCALE+t,piste:'rdv',ancre:'repere',d:{type:'rdv',id:esp}});
 });
 return {format:'voyages-compositeur',version:1,titre:titre||'Mon voyage',duree:route.length*ESCALE,tempo:null,musique:null,elements,marqueurs:[],sections:[],hote:{abysses:'voyage'}};
}
// Le programme du compositeur → une route : les escales par ordre de début, chaque rendez-vous rangé dans l'escale qui contient son passage.
function routeDeProgramme(P){
 const es=P.elements.filter(e=>e.piste==='escales').sort((a,b)=>a.t-b.t);
 const r=es.map(e=>({s:e.d.s,i:e.d.i,k:e.d.k,rdv:[]}));
 if(!r.length)return null;
 for(const e of P.elements)if(e.piste==='rdv'&&e.d.id){
  const j=Math.max(0,Math.min(r.length-1,Math.floor(e.t/ESCALE)));
  r[j].rdv.push([Math.max(0,Math.min(ESCALE-.5,e.t-j*ESCALE)),e.d.id]);
 }
 return r;
}
function appliquerRoute(r,garder=true){
 route.length=0;route.push(...r);planifier();
 if(!garder)return;
 // Gardée en local seulement si elle diffère de la traversée d'origine.
 const origine=JSON.stringify(routeDefaut().map(resolu).filter(e=>e.s!==undefined)),ici=JSON.stringify(r);
 try{if(ici===origine)localStorage.removeItem(CLE_ROUTE);else localStorage.setItem(CLE_ROUTE,ici)}catch(e){}
}
function routeOrigine(){
 try{localStorage.removeItem(CLE_ROUTE)}catch(e){}
 appliquerRoute(routeDefaut().map(resolu).filter(e=>e.s!==undefined),false)
}
// Au chargement : le voyage composé la dernière fois, s'il y en a un (sinon la traversée d'origine reste en place).
(function(){
 try{const r=JSON.parse(localStorage.getItem(CLE_ROUTE)||'null');
  if(Array.isArray(r)&&r.length&&r.every(e=>sets[e.s]&&sites[e.i]&&sites[e.i].shots[e.k])){route.length=0;route.push(...r);planifier()}}catch(e){}
})();

// Se placer à l'instant t du voyage (le compositeur saute, ou on embarque) sans changer l'état de pause.
function allerA(t){
 const garde=paused,n=Math.max(0,Math.min(route.length-1,Math.floor(t/ESCALE))),a=legInfo(n);
 install(a.i,a.k,null,n,Math.max(0,t-n*ESCALE));
 paused=garde;syncPlay()
}
// Les escales restent bout à bout, dans l'ordre où l'on a posé leurs débuts.
function tasser(){
 const P=compo.comp.programme,es=P.elements.filter(e=>e.piste==='escales').sort((a,b)=>a.t-b.t);
 compo.ignorer=true;
 es.forEach((e,j)=>{if(Math.abs(e.t-j*ESCALE)>1e-6)compo.comp.modifier(e.id,{t:j*ESCALE})});
 compo.ignorer=false
}
function vignetteEscale(d){
 const k='v'+d.s;if(compo[k])return compo[k];
 const c=document.createElement('canvas');c.width=96;c.height=56;
 try{const [key,cell]=sets[d.s],pic=pictures[key],[x,y,w,h]=cellUV(cell);c.getContext('2d').drawImage(pic,x*pic.width,y*pic.height,w*pic.width,h*pic.height,0,0,96,56)}catch(e){}
 return compo[k]=c
}
function creerCompo(){
 if(compo.comp)return;
 creerRegie();   // les pistes de la prise : la régie existe même fermée
 const f=document.createElement('section');f.id='compo';f.setAttribute('aria-label','Mon voyage');
 f.innerHTML='<div id="compoHead"><b>Mon voyage</b><button id="compoClose" aria-label="Fermer"></button></div><div id="compoBody"></div>';
 document.body.append(f);compo.feuille=f;
 $('compoClose').innerHTML=icon('close');$('compoClose').onclick=()=>monVoyage(false);
 compo.comp=COMPOSITEUR.creer({
  hote:$('compoBody'),cle:'voyages-abysses-voyage',disposition:'empiler',
  pistes:[pisteEscales,pisteRdv,...REGIE.pistes([]).map(p=>Object.assign({facultative:true},p))],
  libelles:{repere:'passage',debut:'entrée',element:'élément',elements:'éléments'},
  duree:el=>el.d.type==='escale'?ESCALE:el.d.type==='rdv'?RDV_DUREE:(show.regie?show.regie.duree(el.d):(el.d.duree||1)),
  repere:el=>el.d.type==='rdv'?RDV_AVANT:0,
  nom:el=>el.d.type==='escale'?nomEscale(el.d):el.d.type==='rdv'?nomEspece(el.d.id):(el.d.nom||el.d.type),
  couleur:el=>el.d.type==='escale'?css8(setColors[el.d.s].map(v=>Math.min(1,v*3+.12))):el.d.type==='rdv'?'#ffd27a':'#9fd4ff',
  vignette:el=>el.d.type==='escale'?vignetteEscale(el.d):null,
  accepte:(el,piste)=>el.d.type==='escale'?piste==='escales':el.d.type==='rdv'?piste==='rdv':piste!=='escales'&&piste!=='rdv',
  jouer(el,o){
   // Les rendez-vous et les escales sont joués par le voyage lui-même (planifier) ; seuls les gestes de la régie passent ici.
   if(!TYPES_REGIE.includes(el.d.type))return;
   live.on=true;live.etat=live.etat||{figures:[],lumiere:1};show.regie.jouerElement(el.d,o)
  },
  aller(t){if(compo.on&&!compo.ignorer)allerA(t)},
  surLecture(e){
   if(!compo.on)return;
   if(e==='lecture'){paused=false;syncPlay();allerA(compo.comp.temps())}
   else{paused=true;syncPlay()}
  },
  surChange(r){
   if(!compo.on||compo.ignorer||r==='glisser')return;
   tasser();
   const nr=routeDeProgramme(compo.comp.programme);
   if(nr){appliquerRoute(nr);compo.comp.programme.duree=route.length*ESCALE;if(rail)allerA(compo.comp.temps())}
  },
  actions(sel){
   const l=[];
   if(!sel.length){
    l.push({label:'Embarquer',fn:embarquer,classe:'cp-plein',titre:'Lire ce voyage depuis la tête de lecture',avant:true});
    l.push({label:'+ Escale…',fn:choisirEscale,avant:true});
    l.push({label:'+ Rendez-vous…',fn:choisirRendezVous,avant:true});
   }
   return l;
  },
  menu:()=>[{label:'Remettre la traversée d’origine',fn:()=>{routeOrigine();compo.comp.importer(programmeDeRoute('Mon voyage'),{sansMemo:true})}}],
  audio:()=>AC?{contexte:AC,destination:master}:null
 });
}
function embarquer(){
 const c=compo.comp;paused=false;syncPlay();allerA(c.temps());c.lire(c.temps());toast('Bon voyage')
}
function choisirEscale(){
 const c=compo.comp,vus=new Set(),choix=routeDefaut().map(resolu).filter(e=>{if(e.s===undefined||vus.has(e.s))return false;vus.add(e.s);return true});
 c.dialogue('Ajouter une escale',corps=>{
  corps.innerHTML='<div class="cp-l"><span>Escale</span><select id="cEscale">'+choix.map((e,n)=>'<option value="'+n+'">'+nomEscale(e)+'</option>').join('')+'</select></div>'
 },corps=>{
  const e=choix[+corps.querySelector('#cEscale').value],P=c.programme,fin=Math.max(0,...P.elements.filter(x=>x.piste==='escales').map(x=>x.t+ESCALE));
  c.ajouter({t:fin,piste:'escales',ancre:'debut',d:{type:'escale',s:e.s,i:e.i,k:e.k}})
 })
}
function choisirRendezVous(){
 const c=compo.comp,liste=catalog.filter(x=>!x.fiction&&x.id!=='givre');
 c.dialogue('Ajouter un rendez-vous',corps=>{
  corps.innerHTML='<div class="cp-l"><span>Espèce</span><select id="cEsp">'+liste.map(x=>'<option value="'+x.id+'">'+x.fr+'</option>').join('')+'</select></div><p>Elle entre hors du hublot '+RDV_AVANT+' s avant son passage, placé à la tête de lecture.</p>'
 },corps=>{
  c.ajouter({t:Math.max(RDV_AVANT,c.temps()),piste:'rdv',ancre:'repere',d:{type:'rdv',id:corps.querySelector('#cEsp').value}})
 })
}
// Ouvre (ou ferme, avec false) l'atelier. Avec une prise de la régie : elle est posée sur ses pistes.
function monVoyage(prise){
 const on=prise!==false;
 if(on===compo.on&&!prise)return;
 if(on){
  closePanel();if(live.on)spectacle(false);creerCompo();
  const P=programmeDeRoute('Mon voyage');
  if(prise&&prise.elements){
   let id=Math.max(...P.elements.map(e=>e.id))+1;
   for(const e of prise.elements)P.elements.push({...e,id:id++});
   P.hote.regie=prise.hote&&prise.hote.regie;P.titre='Mon voyage et ma prise';P.duree=Math.max(P.duree,prise.duree||0)
  }
  compo.on=true;compo.enPause=paused;
  document.body.classList.add('compo-on');
  compo.ignorer=true;compo.comp.importer(P,{sansMemo:true});compo.comp.activer(true);compo.ignorer=false;
  const cadrer=()=>{if(compo.on){compo.comp.ajusterVue();compo.comp.redessiner()}};
  requestAnimationFrame(()=>requestAnimationFrame(cadrer));setTimeout(cadrer,350);
  paused=true;syncPlay();if(!rail)allerA(0);else allerA(routeTime)
  resize()
 }else{
  compo.on=false;document.body.classList.remove('compo-on');if(compo.comp){compo.comp.arreter();compo.comp.activer(false)}
  if(show.regie&&!document.body.classList.contains('show-on')){live.on=false;illumManual=false;lampU=1;live.etat=null}
  paused=false;syncPlay();pads();resize()
 }
}
