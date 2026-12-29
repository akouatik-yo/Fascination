/* Nimbus — les créations de la foudre (La nuit des ferrailleurs, La sphère captive, Le cabinet des arcs, L'iris électrique)
   Repris de la coque d'Égide du module reçu (duels arena.ai, voir CREDITS.md), mais rendu comme le ciel :
   le dessin 2D d'origine est aiguillé par LUMIERE en matière (jouets, pièces) et en émission (arcs, lueurs) ;
   la photo du décor est éclairée par les éclats eux-mêmes (le palier le plus large du halo sert de lumière portée),
   puis tirée par la même courbe que le ciel. En portrait, la photo se prolonge floue au lieu d'une bande noire.
   La sphère reprend des globes 3D écartés l'hésitation des filaments et la bouffée de plasma au repos ;
   les gaz ont la couleur de leurs raies d'émission (table CIE). Écrit pour Voyages (GPL-3.0). */
'use strict';
const FOUDRE = (() => {
const $=s=>document.getElementById(s),cv=$('foudreCanvas'),R=Math.random,pi=Math.PI,tau=2*pi,{sin,cos,hypot,min,max,abs,exp,sqrt}=Math,cl=(a,l=0,h=1)=>max(l,min(a,h)),rand=(a,b)=>a+(b-a)*R(),pick=a=>a[Math.floor(R()*a.length)]
let L=null,g=null,ouvert=false,repos=0,budget=1.4e6
const media=EGIDE_MEDIA,toys=new Image();toys.src=media.toys
const photos={};for(const k of ['fun','lab','ball']){photos[k]=new Image();photos[k].src=media[k]}
let W,H,S,D,t=0,last=0,mode='',sheet=0,frame=null,paused=false,intensity=.6,sound=false,ac,bus,buf,hum,humVol,gas=0,auto=false,slow=false,phase=0,lab=0,energy=.7,style=0,quality=1,avg=.02,lastTouch=0,version=0,held=new Map(),parts=[],hits=[],objects=[],streak=0,prev=-10,zap=0,rumble=0,autoAt=0,shape=0,focus=null
const currents=Array.from({length:22},()=>({x:0,y:0,p:0}));let blastAt=-5;let gases=[['Argon',214,292],['Néon',354,23],['Xénon',189,239],['Aurore',147,199],['Opale',298,177]]
function wake(){lastTouch=performance.now();document.body.classList.remove('foudre-calme')}
function taille(){
 W=innerWidth;H=innerHeight;S=min(W,H);D=1
 budget=(modestDevice?5e5:9e5)*quality*quality
 L.taille(W,H,{budget,budgetE:budget*.34})
}
// cadre de la photo, comme la coque d'origine le posait en CSS
function cadre(){
 if(mode==='ball')return [(W-S)/2,(H-S)/2,S,S]
 if(mode==='lab'){const w=min(W,H*2.15),h=min(H,W*.79);return [(W-w)/2,(H-h)/2,w,h]}
 if(mode==='fun'){const w=max(W,H*1.24);return [(W-w)/2,0,w,H]}
 return null
}
let nImage=0
function rendre(dt){
 const r=cadre(),ph=photos[mode]
 L.photo(r&&ph&&ph.naturalWidth?ph:null)
 L.rendre({dt,expo:1.32,halo:.9,amb:.86,portee:.85+zap*.3,persistance:1,photo:r?{rect:r}:null,fond:mode==='iris'?[.03,.025,.09]:[.01,.01,.03]})
}
function commandes(){
 if(!ouvert)return []
 const c=[],agir=f=>()=>{f();wake();note()}
 const key=(id,nom,icone,f,plus)=>c.push(Object.assign({id,nom,icone,type:'action',faire:agir(f)},plus))
 const choisir=(id,nom,icone,lire,f)=>c.push({id,nom,icone,type:'outil',lire,ecrire:agir(f)})
 const bascule=(id,nom,icone,lire,f)=>c.push({id,nom,icone,type:'bascule',lire,ecrire:agir(f)})
 const gaz=()=>c.push({id:'gaz',nom:'Gaz',icone:'nbgaz',type:'choix',choix:gases.map((g,i)=>({id:i,nom:g[0]})),lire:()=>gas,ecrire:agir2(v=>gas=v)})
 const agir2=f=>v=>{f(v);wake();note()}
 const demo=()=>bascule('demo','Démonstration','nbdemo',()=>auto,()=>{auto=!auto;autoAt=t})
 if(mode==='fun'){[['frappe','Frappe','nbeclair'],['fournaise','Fournaise','nbfeu'],['ricochet','Ricochet','nbricochet']].forEach(([id,n,ic],i)=>choisir(id,n,ic,()=>style===i,()=>style=i));key('surcharge','Surcharge','nbenergie',()=>overload());key('refaire','Recommencer','nbauto',reset);demo()}
 if(mode==='ball'){gaz();key('eruption','Éruption','surprise',()=>{zap=1;boom(.6)});demo()}
 if(mode==='iris'){gaz();c.push({id:'petales',nom:'Pétales',icone:'nbpetales',type:'choix',choix:[6,9,12,16].map((n,i)=>({id:i,nom:n+' pétales'})),lire:()=>shape,ecrire:agir2(v=>shape=v)});key('impulsion','Impulsion','surprise',()=>zap=1)}
 if(mode==='lab'){
  [['etincelle','Étincelle','nbeclair'],['champ','Champ','nbchamp'],['chevelure','Chevelure','nbchevelure'],['arc','Arc ascendant','nbarc']].forEach(([id,n,ic],i)=>choisir(id,n,ic,()=>lab===i,()=>{lab=i;phase=0;samples=[]}))
  c.push({id:'energie',nom:'Énergie',icone:'nbenergie',type:'curseur',min:.1,max:1,pas:.01,lire:()=>energy,ecrire:v=>energy=v,texte:v=>Math.round(v*100)+' %'})
  gaz();if(H<=W*1.27)bascule('oscillo','Oscillo','nboscillo',()=>scopeOn,()=>scopeOn=!scopeOn)
 }
 return c
}
function note(){
 $('foudreNote').textContent=mode==='lab'&&H>W*1.27?'':mode==='fun'?(streak>1?'Enchaînement × '+streak+'   ·   '+['Pluie de boulons','Ça chauffe !','Tonnerre en boîte','Festival de miettes'][streak%4]:'Balaie les jouets. Trois doigts déclenchent la surcharge.') :mode==='ball'?'Pose plusieurs doigts sur le verre, puis rapproche-les.':mode==='iris'?'Glisse pour orienter la corolle. Deux doigts pour l’ouvrir.':['Le canal progresse puis s’illumine. Glisse pour guider le passage.','Deux charges opposées. Déplace la sonde pour lire la direction du champ.','Des filaments se divisent autour des électrodes. Touche pour les réunir.','L’air chaud monte, l’arc s’étire puis se reforme.'][lab]
}
function audio(){
 if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:0.1});bus=ac.createGain();let limiter=ac.createDynamicsCompressor();bus.connect(limiter).connect(window.SORTIE_AUDIO?SORTIE_AUDIO.creer(ac,{reglages:{ajustement:-0.85}}).entree:ac.destination)   // [vague 3] sortie commune, niveau inchangé

 buf=ac.createBuffer(1,ac.sampleRate*1.6,ac.sampleRate);const data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=R()*2-1
 hum=ac.createOscillator();humVol=ac.createGain();hum.type='triangle';humVol.gain.value=0;hum.connect(humVol).connect(bus);hum.start()}
 ac.resume()
}
let sounding=0,modAt=-1;function tone(f,end,d,v,type='sine',delay=0){
 if(!ac||!sound||paused||sounding>=26)return
 const n=ac.currentTime+delay,amp=ac.createGain();let o
 if(type==='noise'){o=ac.createBufferSource();o.buffer=buf;let filter=ac.createBiquadFilter();filter.frequency.setValueAtTime(f,n);filter.frequency.exponentialRampToValueAtTime(end,n+d);o.connect(filter).connect(amp)}
 else{o=ac.createOscillator();o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(end,n+d);o.connect(amp)}
 amp.gain.setValueAtTime(.0001,n);amp.gain.exponentialRampToValueAtTime(v,n+.007);amp.gain.exponentialRampToValueAtTime(.0001,n+d);amp.connect(bus);sounding++;o.onended=()=>{sounding--;amp.disconnect();o.disconnect()};o.start(n);o.stop(n+d+.02)
}
function boom(v){tone(5400,250,.32,v*.34,'noise');tone(178,32,.74,v*.61);tone(720,100,1.52,v*.88,'noise',.06)}
function voice(i){
 const list=[[740,404,720,332],[1720,2210,1720,2200],[190,830,1318],[784,1046,1318,1568],[311,98,55],[780,340,1220,220],[261,329,392,523,195],[300,490,540,470,800],[950,470,265,185]]
 list[i].forEach((f,j)=>tone(f,f*(i===0?.52:i===8?.35:1.04),i===3?.64:.23,.15,[0,5,6].includes(i)?'triangle':'sine',j*.085))
}
const dots=new Map()
function glow(x,y,r,h,a=1){
 if(a<.004||r<.2)return
 // en lumière : le GPU, en flottants (pas d'anneaux, pas de remplissage) ; sinon la pastille dessinée
 if(g.lumiere&&g.lumiere()){L.lueur(g.M,x,y,r,'hsl('+(Math.round(h/6)*6)+',100%,58%)',cl(a*.3),0);return}
 let k=Math.round(h/6)*6,im=dots.get(k)
 if(!im){im=document.createElement('canvas');im.width=im.height=128;let q=im.getContext('2d'),f=q.createRadialGradient(64,64,0,64,64,64)
 for(let [s,b] of [[0,1],[.08,.7],[.24,.32],[.55,.09],[1,0]])f.addColorStop(s,'hsla('+k+',100%,58%,'+b+')')
 q.fillStyle=f;q.fillRect(0,0,128,128);dots.set(k,im)}
 g.globalAlpha=cl(a*.3);g.drawImage(im,x-r,y-r,2*r,2*r);g.globalAlpha=1
}
function line(p,col,w,a=1){
 if(p.length<2||a<=0)return
 if(g.lumiere&&g.lumiere()){L.trait(g.M,p,col,max(.33,w),cl(a));return}
 g.beginPath();g.moveTo(...p[0]);for(let i=1;i<p.length;i++)g.lineTo(...p[i])
 g.globalAlpha=cl(a);g.lineWidth=max(.33,w);g.strokeStyle=col;g.stroke();g.globalAlpha=1
}
function fire(p,h,w,a=1){
 let c='hsl('+h+',100%,62%)',u=(.42+intensity*.78)*a
 if(g.lumiere&&g.lumiere()){if(p.length>1&&u>0)L.trait(g.M,p,'hsl('+Math.round(h)+',100%,62%)',max(.33,w),min(u,1.6),true);return}
 line(p,c,w*4,.1*u);line(p,c,w*1.7,.45*u);line(p,'#fffaff',w*.8,u*.7)
}
function bolt(A,B,n=6,s=.15,seed=R()*1e7){
 let p=[A,B],r=()=>((seed=Math.imul(seed|0,1664525)+1013904223|0)/2147483648)
 for(let j=0;j<n;j++){
 let q=[p[0]]
 for(let i=1;i<p.length;i++){let [x,y]=p[i-1],[u,v]=p[i],d=r()*s,z=r()*.07
 q.push([(x+u)/2-(v-y)*d+(u-x)*z,(y+v)/2+(u-x)*d+(v-y)*z],p[i])}
 p=q;s*=.952
 }return p
}
function tree(p,h,w,a,seed,branches=8){
 fire(p,h,w,a)
 for(let j=0;j<branches;j++){
 const i=1+Math.floor((.12+.72*(sin(j*3.1+seed)*.5+.5))*(p.length-2)),[x,y]=p[i],ang=Math.atan2(y-p[i-1][1],x-p[i-1][0])+sin(j*23+seed)*1.25,L=S*(.06+.15*abs(sin(seed+j)))
 const q=bolt([x,y],[x+cos(ang)*L,y+sin(ang)*L],4,.24,seed+j*325)
 fire(q,h+15,w*.34,a*.64);let [u,v]=q[8];line(bolt(q[8],[u+L*.44*cos(ang+1),v+L*.44*sin(ang+1)],3,.24,j+seed),'#99abff',w*.25,a*.52)
 }
}
function light(){g.globalCompositeOperation='lighter'}
function normal(){g.globalCompositeOperation='source-over';g.globalAlpha=1}
function ball(step){
 let X=W*.499,Y=H/2-S*.031,r=S*.449,[_,a,b]=gases[gas],targets=[...held.values()]
 // laissée seule, la sphère lâche de temps en temps une bouffée de plasma (repris du globe 3D)
 if(!targets.length&&!auto&&t-repos>7.5){repos=t+rand(0,3);zap=max(zap,.55);tone(140,60,1.1,.09,'triangle')}else if(targets.length)repos=t
 if(auto&&!targets.length)for(let i=0;i<2;i++)targets.push({x:X+r*.87*sin(t*.71+i*2),y:Y+r*.84*cos(t*.48+i*1.7)})
 const pts=targets.slice(0,6).map(v=>{let dx=v.x-X,dy=v.y-Y,l=max(1,hypot(dx,dy)/r);return [dx/l,dy/l]})
 g.save();g.beginPath();g.arc(X,Y,r*1.004,0,tau);g.clip();L.decouper(X,Y,r*1.004);light()
 glow(X,Y,r*1.36,a,(.21+zap*.42)*.35);glow(X,Y,r*.56,b,.33*.5)
 for(let i=0;i<22;i++){
  const u=i*2.39996+sin(t*.27+i)*.32+t*.082,depth=sin(i*7.3+t*.49)*.87,k=sqrt(1-depth*depth)
  let dx=cos(u)*k,dy=sin(u)*k,dst=pts.length&&i<min(16,pts.length*6)?pts[i%pts.length]:null
  const stream=currents[i]
  // le filament hésite avant de rejoindre le doigt (il sonde, frémit), puis s'y accroche (repris du globe 3D)
  if(dst&&!stream.dst){stream.dst=true;stream.hes=t+.09+(i%6)*.065+rand(0,.14)}else if(!dst)stream.dst=false
  const pret=!dst||t>stream.hes,ease=1-exp(-step*(dst?(pret?9:1.2):4))
  if(dst){stream.x+=(dst[0]/r-stream.x)*ease;stream.y+=(dst[1]/r-stream.y)*ease}
  stream.p+=((dst?(pret?1:.35):0)-stream.p)*ease
  if(dst&&!pret){dx+=sin(t*41+i)*.025;dy+=cos(t*37+i)*.025}
  dx+=(stream.x-dx)*stream.p;dy+=(stream.y-dy)*stream.p
  let l=hypot(dx,dy),ang=Math.atan2(dy,dx),nx=-sin(ang),ny=cos(ang),brightness=(dst?1.14:.45+.37*cos(t*1.85+i*8))*(depth<0&&!dst?.63:1),p=[],A=t*(1.5+.22*sin(i))+i*285
  for(let j=0;j<=42;j++){
    const q=j/42,k=sin(q*pi),s=k*(.088*sin(A+q*7)+.031*sin(q*16-A*2)+.014*sin(q*35+i+t*4)+.007*sin(j*12.5+i*4+t*19)+.052*sin(i*3))*(1+zap)
    const v=(.098+(l-.098)*q)*r, bend=s*r
    p.push([X+cos(ang)*v+nx*bend,Y+sin(ang)*v+ny*bend])
  }
  let w=S*.003*(.63+.5*brightness+zap*.55),col=a+20*sin(i)
  fire(p.slice(0,17),col,w*1.27,brightness*.8);fire(p.slice(15,35),col*.48+b*.52,w,brightness);fire(p.slice(33),b,w*1.36,brightness)
  let end=p[42];glow(...end,r*(dst?.23:.12),b,.76*brightness);glow(...p[0],r*.14,a,brightness)
  if(i%3===0||dst){let q=p.slice(25).map(([x,y],j)=>[x+nx*r*j*.005*sin(A),y+ny*r*j*.005*sin(A)]);fire(q,b,w*.55,.6*brightness)}
 }
 for(let i=0;i<pts.length;i++){
  const p=pts[i],x=X+p[0],y=Y+p[1];glow(x,y,r*.28,b,.94)
  for(let j=0;j<12;j++){let v=j*2.4+t;fire(bolt([x,y],[x+cos(v)*r*.12,y+sin(v)*r*.12],4,.24,Math.floor(t*9)+j*97),b,.7,.5)}
  if(i&&hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])<r*1.5)fire(bolt([x,y],[X+pts[i-1][0],Y+pts[i-1][1]],6,.14,Math.floor(t*10)),b,S*.004,1)
 }
 line(Array.from({length:49},(_,i)=>[X+cos(i*tau/48)*S*.052,Y+sin(i*tau/48)*S*.052]),'hsl('+a+',100%,72%)',S*.004,.8);glow(X,Y,S*.14,a,.72);g.restore()
}
let scopeOn=false,samples=[];
function instrument(dt,seul){
 const tall=H>W*1.27,ww=tall?W*.86:min(230,W*.235),hh=tall?min(96,H*.092):min(82,H*.146),x=tall?(W-ww)/2:W*.025,y=tall?H*.5+W*.395+14:H*.505
 const fraction=phase%1
 let signal=energy*([fraction<.414?fraction*.45:.13+.84*exp(-6*(fraction-.414))*(.93+.07*sin(phase*140)),.62,.49+.25*sin(phase*38)*cos(phase*22),1-fraction*.77][lab])
 samples.push(signal);if(samples.length>144)samples.shift()
 if(seul)return   // l'image d'avant est gardée : on relève seulement la mesure
 if(tall&&H*.5-W*.395>140){
   const y0=H*.5-W*.395-74
   g.fillStyle='#ffda91';g.font='19px Georgia';g.textAlign='center';g.fillText(['Amorçage du canal','Lignes de champ','Décharge ramifiée','Convection'][lab],W/2,y0)
   g.font='13px system-ui';g.fillStyle='#bacfe7'
   g.fillText(['Un chemin conducteur précède le trait lumineux.','Les lignes relient la charge positive à la négative.','Plusieurs chemins rivalisent dans le gaz.','Le canal se refroidit et finit par se rompre.'][lab],W/2,y0+27,W*.9)
 }
 if(tall&&y+hh>H-155)return;if(!tall&&!scopeOn)return
 g.save();g.translate(x,y)
 g.fillStyle='#0a161cde';g.strokeStyle='#c3975e';g.lineWidth=1;g.beginPath();if(g.roundRect)g.roundRect(0,0,ww,hh,9);else g.rect(0,0,ww,hh);g.fill();g.stroke()
 for(let i=1;i<12;i++)line([[ww*i/12,hh*.31],[ww*i/12,hh*.93]],'#476d73',.6,.6)
 for(let i=0;i<5;i++)line([[6,hh*(.31+.15*i)],[ww-6,hh*(.31+.15*i)]],'#476d73',.6,.6)
 g.fillStyle='#f4d197';g.textAlign='left';g.font=(tall?11:10)+'px system-ui';g.fillText(lab===1?'EXCITATION RELATIVE':'LUMIÈRE SIMULÉE',10,hh*.22,ww*.67);g.textAlign='right';g.fillText(Math.round(signal*100)+' %',ww-10,hh*.22)
 let p=samples.map((v,i)=>[ww-7-(samples.length-1-i)*(ww-14)/143,hh*(.9-v*.58)])
 line(p,'#54ffb1',4,.23);line(p,'#84ffe4',1.25);glow(...p.at(-1),9,159,.9)
 g.restore()
}

function cabinet(dt){
 const w=min(W,H*2.15),h=min(H,W*.79),y=H/2-h*.13,left=W/2-.259*w,right=W/2+.259*w,L=[left+.032*w,y],B=[right-.032*w,y],a=gases[gas][1],b=gases[gas][2],f=held.values().next().value
 phase+=dt*(slow?.13:1)*(.46+energy*.92);let q=phase%1,key=Math.floor(phase)*3821+65132
 const P=f?[cl(f.x,L[0]+5,B[0]-5),cl(f.y,y-h*.28,y+h*.34)]:null
 light()
 if(lab===1){
  const field=(x,z)=>{let l=max(1,hypot(x-left,z-y))**3,r=max(1,hypot(x-right,z-y))**3,u=(x-left)/l-(x-right)/r,v=(z-y)/l-(z-y)/r;return [u,v,hypot(u,v)]}
  for(let j=-13;j<=13;j++){
   let x=left+cos(j*.126)*w*.04,z=y+sin(j*.126)*w*.04,p=[]
   for(let i=0;i<185;i++){let [u,v,m]=field(x,z);p.push([x,z]);x+=w*.004*u/m;z+=w*.004*v/m;if(hypot(x-right,z-y)<.037*w||abs(z-y)>h*.38)break}
   line(p,'hsl('+(a+j*2)+',90%,70%)',1,.26+energy*.46)
   glow(...p[Math.floor(q*p.length)],S*.014,b,.92)
  }
  let [x,z]=P||[W*.5,y+sin(t)*h*.14],[u,v,m]=field(x,z),d=Math.atan2(v,u),l=S*.08,e=[x+l*cos(d),z+l*sin(d)]
  glow(x,z,22,44);line([[x,z],e],'#ffdb85',2)
  for(let k of [-.5,.5])line([e,[e[0]-13*cos(d+k),e[1]-13*sin(d+k)]],'#ffdb85',2)
  g.fillStyle='#ffdf9d';g.font='13px system-ui';g.textAlign='center';g.fillText('Champ relatif  '+(m*(.259*w)**2*.5*energy).toFixed(2),x,z-20)
 }else if(lab===2){
  for(let i=0;i<32;i++){
   let leftSide=i%2===0,start=leftSide?L:B,dir=leftSide?1:-1,z=i*67+t*.38,end=P||[start[0]+w*dir*(.08+.122*abs(sin(z))),y+sin(z*1.24)*h*.21]
   fire(bolt(start,end,5,.18,Math.floor(phase*6)+i*13019),leftSide?a:b,S*.0019,.3+.44*energy)
  }
 }else{
  let M=P||[W/2,y+(lab===3?(.12-.395*q):.072*sin(key))*h]
  let p=bolt(L,M,6,.16,key).concat(bolt(M,B,6,.155,key+87).slice(1))
  let progress=lab===3?1:cl(q*2.42),lit=lab===3?.85:progress===1?.19+.89*exp(-(q-.414)*3.9)*(.92+.08*sin(q*64)):.34
  let walk=p.slice(0,max(2,Math.ceil(p.length*progress)))
  tree(walk,a,S*.004*(.6+energy),lit,key,progress===1?10:4)
  glow(...walk.at(-1),S*.12,b,lit)
  if(progress===1&&key!==prev){tone(3200,300,.24,.21,'noise');tone(210,59,.4,.19);prev=key}
  if(lab===0&&progress===1)glow(...M,S*.4,a,lit*energy*.15)
 }
 for(let p of [L,B])glow(...p,S*.1,a,(.3+energy*.6)*.6*(.8+.2*sin(t*24)))
 normal()
}
function reset(){
 objects=[];hits=[];parts=[];streak=0;prev=-10
 let portrait=W/H<1.09,N=portrait?6:5
 for(let j=0;j<N;j++){
  // en portrait, la rangée du bas se pose sur le plancher (son bord est à 71 % de la hauteur), au-dessus des commandes
  const s=min(W/(portrait?4.1:6.7),H*(portrait?.22:.254)),x=portrait?W*(.18+(j%3)*.32):W*(.127+.1865*j),y=portrait?(j<3?H*.44:H*.8-s*.46):H*.772-s*.46+(j%2)*s*.08
  objects.push({i:[0,1,2,5,8,7][j],x,y,s,alive:true,born:-1,heat:0,kick:0,mark:-2})
 }
 note()
}
// planche des jouets : 3 × 3 cases égales, chaque objet posé au bas de sa case
// les jouets ont été photographiés en plein jour : on les met une fois pour toutes dans la nuit du décor (couleurs retenues,
// ciel froid d'en haut, lampes chaudes d'en bas) ; les éclairs les rallument ensuite par la lumière portée
let nuitDesJouets=null
function jouets(){
 if(nuitDesJouets||!toys.naturalWidth)return nuitDesJouets||toys
 const w=toys.naturalWidth,h=toys.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const q=c.getContext('2d'),cw=w/3,ch=h/3
 q.drawImage(toys,0,0)
 q.globalCompositeOperation='saturation';q.globalAlpha=.34;q.fillStyle='#808080';q.fillRect(0,0,w,h);q.globalAlpha=1
 q.globalCompositeOperation='multiply'
 for(let i=0;i<9;i++){const x=i%3*cw,y=Math.floor(i/3)*ch,f=q.createLinearGradient(x,y,x+cw*.25,y+ch);f.addColorStop(0,'#a9bbdc');f.addColorStop(.45,'#97999f');f.addColorStop(1,'#7f5f48');q.fillStyle=f;q.fillRect(x,y,cw,ch)
  const u=q.createLinearGradient(x+cw*.15,0,x+cw*.9,0);u.addColorStop(0,'#ffffff');u.addColorStop(.55,'#e2dfe2');u.addColorStop(1,'#8d8c9c');q.fillStyle=u;q.fillRect(x,y,cw,ch)}
 q.globalCompositeOperation='destination-in';q.drawImage(toys,0,0)
 return nuitDesJouets=c
}
function sprite(i,x,y,s,c=0,r=0,n=1){
 const sw=toys.naturalWidth/3,sh=toys.naturalHeight/3,sy=Math.floor(i/3)*sh
 if(toys.naturalWidth)g.drawImage(jouets(),(i%3+c/n)*sw,sy+r*sh/n,sw/n,sh/n,x,y,s,s)
}
function spawn(x,y,k,i,n,scale){
 for(let j=0;j<n;j++){
 let a=rand(-pi,0),v=S*rand(.16,1.08),life=rand(.52,1.54)
 parts.push({x,y,vx:cos(a)*v,vy:sin(a)*v-S*.18,rot:R()*tau,w:rand(-10,10),life,age:0,k,i,j,s:scale*(k==='piece'?.25:rand(.03,.105)),h:rand(17,58)})
 }
 if(parts.length>650)parts.splice(0,parts.length-650)
}
function burst(o){
 if(!o.alive)return;o.alive=false;o.back=t+rand(1.7,2.7);o.heat=0;rumble=max(rumble,.47);zap=.55
 streak=t-prev<2.6?streak+1:1;prev=t;note()
 if(style===1)spawn(o.x,o.y,'flame',o.i,26,o.s)
 spawn(o.x,o.y,'piece',o.i,16,o.s);spawn(o.x,o.y,'spark',o.i,36,o.s)
 spawn(o.x,o.y,['bubble','gear','toast','coin','melon','gear','paper','corn','bubble'][o.i],o.i,[32,16,5,35,28,21,76,45,43][o.i],o.s)
 boom(.72);voice(o.i)
}
function strike(x,y,from,force=false){
 let o=null,dist=Infinity
 for(let a of objects){let d=hypot(a.x-x,a.y-y);if(a.alive&&d<a.s*.72&&d<dist){dist=d;o=a}}
 let start=from||[x+rand(-.18,.18)*W,-5],end=o?[o.x,o.y-o.s*.14]:[x,y]
 hits.push({start,end,age:0,key:R()*1e7,col:style===1?25:style===2?173:228})
 if(hits.length>20)hits.shift()
 if(o){o.mark=t;o.kick=.33
 if(style===1&&!force){o.heat+=.16;spawn(x,y,'spark',o.i,8,o.s);tone(5200,400,.31,.3,'noise');if(o.heat<1)return}
 burst(o)
 if(style===2&&!from&&!force){
 let a=objects.filter(e=>e.alive).sort((a,b)=>abs(a.x-x)-abs(b.x-x));for(let j=0;j<min(2,a.length);j++){a[j].chain=t+.125*(j+1);a[j].from=j?[a[j-1].x,a[j-1].y]:end}
 }
 }else{spawn(x,y,'spark',0,10,S*.23);boom(.21)}
}
function overload(){blastAt=t;for(let i=0;i<objects.length;i++){objects[i].chain=t+.075*i;objects[i].from=null}zap=1;rumble=.85}
function carnival(dt){
 if(t-blastAt<1){
   light();let b=t-blastAt
   for(let j=0;j<3;j++){g.beginPath();g.ellipse(W/2,H*.71,W*(b+.06)*(.51+j*.1),H*b*.28,0,0,tau);g.lineWidth=S*.007*(1-b);g.strokeStyle='hsla('+(192+32*j)+',100%,76%,'+((1-b)**3)+')';g.stroke()}
   normal()
 }
 if(auto&&t>=autoAt){autoAt=t+rand(.5,1.4);let a=pick(objects.filter(o=>o.alive));if(a)strike(a.x,a.y,null,true)}
 for(let v of held.values())if(t-v.since>.127){strike(v.x,v.y);v.since=t}
 g.save();g.translate(S*.006*rumble*sin(t*132),S*.008*rumble*sin(t*93))
 if(zap){light();glow(W*.49,H*.19,W*.65,226,zap*.29*intensity);normal()}
 for(let o of objects){
  if(o.chain!=null&&o.chain<=t){o.chain=null;if(o.alive)strike(o.x,o.y,o.from,true)}
  if(!o.alive&&t>=o.back){o.i=(o.i+1+Math.floor(R()*8))%9;o.alive=true;o.born=t;o.kick=0}
  if(!o.alive){light();glow(o.x,o.y+o.s*.38,o.s,22,cl(o.back-t-.7)*.43);normal();continue}
  o.kick=max(0,o.kick-dt);if(t-o.mark>1.8)o.heat=max(0,o.heat-dt*.3)
  let a=cl((t-o.born)*2.1),s=o.s*(1-(1-a)**3+.2*sin(a*pi)),y=o.y+sin(t*2+o.x)*o.s*.016-(1-a)*S*.1
  if(W/H<1.09&&o.y<H*.5){
    line([[o.x,0],[o.x,y-s*.45]],'#0c0f22',3)
    line([[o.x+1,0],[o.x+1,y-s*.45]],'#d5ac71',.8)
    glow(o.x,y-s*.48,s*.14,35)
  }
  g.save();g.translate(o.x,y)
  // au sol : une ombre douce, serrée au contact, et le reflet sur les planches mouillées ; un jouet pendu à son fil n'a ni l'une ni l'autre
  if(!(W/H<1.09&&o.y<H*.5)){
   g.save();g.translate(0,s*.47);g.scale(1,.16);const om=g.createRadialGradient(0,0,s*.05,0,0,s*.62);om.addColorStop(0,'rgba(2,3,10,.92)');om.addColorStop(.5,'rgba(2,3,10,.6)');om.addColorStop(1,'rgba(2,3,10,0)');g.fillStyle=om;g.fillRect(-s,-s,2*s,2*s);g.restore()
   g.save();g.scale(1,-.34);g.globalAlpha=.26;sprite(o.i,-s*.5,-s*2.36,s);g.restore();g.globalAlpha=1
  }
  g.rotate(.028*sin(t*2+o.i)+o.kick*sin(t*43));if(o.heat)g.filter='brightness('+(1-.78*o.heat)+') sepia(.8)'
  sprite(o.i,-s/2,-s/2,s);g.filter='none'
  if(o.heat){
  light();for(let j=0;j<13;j++){
    const u=j/12-.5,v=(.52+.22*sin(t*16+j*1.52)+.16*sin(t*7+j))*o.heat*s
    g.beginPath();g.moveTo(u*s*.82-s*.082,s*.32);g.bezierCurveTo(u*s*.79,-v*.37,u*s*.98+s*.14*sin(t*8+j),-.38*s-v*.59,u*s*.78+.057*s*sin(j+t*8),-v*.64-.23*s)
    g.lineTo(u*s*.76+s*.07,s*.27)
    const f=g.createLinearGradient(0,.27*s,0,-.25*s-v*.59);f.addColorStop(0,'#ffb526c0');f.addColorStop(.52,'#ff540090');f.addColorStop(1,'#ff330000')
    g.fillStyle=f;g.fill()
  }
  for(let i=0;i<16;i++){let f=(i*.382+t*1.35)%1;glow(s*(.29*sin(i*32)+.06*sin(f*6+i)),s*(.22-f*o.heat),s*(1-f)*.46,12+f*35,.69*(1-f))}normal()}
  g.restore()
 }
 light()
 for(let e of hits){
  e.age+=dt;let power=exp(-e.age*5)*(.84+.16*cos(e.age*47))+.43*exp(-((e.age-.19)**2)*650),key=Math.floor(e.key)+Math.floor(e.age*12)
  tree(bolt(e.start,e.end,7,.16,key),e.col,S*.006,power,key,13)
  glow(...e.end,S*.22,e.col,power);glow(...e.end,S*.16,33,power*.8)
 }
 hits=hits.filter(e=>e.age<.52);normal()
 for(let p of parts){
  p.age+=dt;let a=cl((p.life-p.age)*3),s=p.s
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.w*dt;p.vy+=S*dt*(p.k==='bubble'?.47:p.k==='paper'?1:1.88)
  if(p.y>H*.84&&p.vy>0){p.vy*=-.46;p.y=H*.84;p.vx*=.78}
  if(p.k==='flame'){
   light();glow(p.x,p.y,s*3,11+30*a,a*.9);glow(p.x,p.y,s,47,a);normal();continue}
  if(p.k==='spark'){light();line([[p.x,p.y],[p.x-p.vx*.028,p.y-p.vy*.028]],'hsl('+p.h+',100%,72%)',1.65,a);glow(p.x,p.y,7,p.h,a*.8);normal();continue}
  g.save();g.translate(p.x,p.y);g.rotate(p.rot);g.globalAlpha=a
  if(p.k==='piece')sprite(p.i,-s/2,-s/2,s,p.j%4,p.j>>2,4)
  else if(p.k==='paper'){g.fillStyle='hsl('+p.j*81+',90%,63%)';g.fillRect(0,0,s*.5,s*.85)}
  else if(p.k==='toast'){g.fillStyle='#c86923';g.fillRect(-s,-s,2*s,2*s);g.fillStyle='#ffd786';g.fillRect(-s*.85,-s*.85,s*1.7,s*1.7)}
  else{g.fillStyle=({bubble:'#47dfff47',gear:'#623b29',corn:'#fff4b4',coin:'#ffbe24',melon:'#fa3348'})[p.k]
  g.strokeStyle=p.k==='melon'?'#86ce40':p.k==='gear'?'#ffa952':'#fff9ce';g.lineWidth=max(s*.12,1)
  g.beginPath();g.arc(0,0,s*.57,0,p.k==='melon'?pi:tau);g.fill();g.stroke()
  if(p.k==='gear')for(let j=0;j<8;j++){g.rotate(pi/4);g.fillRect(-s*.12,-s*.88,s*.24,s*.31)}
  g.fillStyle='#fff9';g.fillRect(-s*.35,-s*.31,s*.18,s*.13)}
  g.restore()
 }
 parts=parts.filter(p=>p.age<p.life);g.restore()
}
function iris(dt){
 const pts=[...held.values()],n=[6,9,12,16][shape],f=pts[0],x=W/2,y=H/2,r=pts.length>1?cl(hypot(f.x-pts[1].x,f.y-pts[1].y)/S,.15,.68):.33+.074*sin(t*.63)
 const h=(gases[gas][1]+t*7)%360
 if(Math.floor(t*1.5)!==prev){prev=Math.floor(t*1.5);let v=110*2**([0,7,12,15,19,15,10,7][prev%8]/12);tone(v,v*1.002,2.4,.17);tone(v*3,v*3,.85,.047)}
 light()
 for(let i=1;i<370;i++){let a=i*13.42,d=(i*.618+t*.06)%1;glow(x+cos(a)*d*W*.63,y+sin(a)*d*H*.64,1.6+d*3,h,.4*d)}
 g.save();g.translate(x,y);g.rotate(f?Math.atan2(f.y-y,f.x-x):t*.14)
 for(let j=0;j<3;j++){
 let p=[]
 for(let i=0;i<=84;i++){
 let u=i*pi/42,d=S*r*(.98-.24*j)*(.12+.88*sin(u/2))*(1+.11*sin(5*u+t)+.021*sin(u*29-t*7)),a=sin(u)*pi/n*(1.17+.42*sin(t+j))+.11*sin(t*.54+u*3)+.014*sin(u*27+t*9)
 p.push([cos(a)*d,sin(a)*d])
 }
 g.rotate(sin(t*.4+j)*.23)
 for(let i=0;i<n;i++){g.rotate(tau/n);fire(p,h+57*j,S*.002,.76);glow(...p[42],S*.076,h+57*j,.42);if(zap>.08)fire(bolt(p[42],[0,0],5,.17),h,S*.002,zap)}
 }
 glow(0,0,S*.23,h+40,.82);g.restore();normal()
}
cv.onpointerdown=e=>{
 wake();cv.setPointerCapture(e.pointerId);if(paused)return
 if(sound)ac?.resume();held.set(e.pointerId,{x:e.clientX,y:e.clientY,since:t})
 if(mode==='fun'){if(held.size>=3)overload();else strike(e.clientX,e.clientY)}
 else if(mode==='lab'){phase=0;prev=-1;tone(1700,220,.25,.11,'noise')}
 else{zap=.46;tone(228+e.clientX/W*300,130,.65,.14)}
}
cv.onpointermove=e=>{let p=held.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;wake()}
cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=e=>held.delete(e.pointerId)
function draw(now){
 let delta=(now-last)/1000;last=now
 if(!ouvert)return
 requestAnimationFrame(draw)
 if(now-lastTouch>5600&&!held.size&&!paused)document.body.classList.add('foudre-calme')
 let active=!paused&&!document.hidden
 if(humVol&&ac.currentTime>modAt){modAt=ac.currentTime+.06;humVol.gain.setTargetAtTime(active&&sound&&mode!=='fun'?.034+held.size*.011:0,ac.currentTime,.12);hum.frequency.setTargetAtTime(54+gas*9+held.size*16+zap*60+sin(t)*2,ac.currentTime,.025)}
 if(!active)return
 const dt=max(0,min(.12,delta));t+=dt;zap=max(0,zap-dt*1.62);rumble=max(0,rumble-dt*2)
 avg=avg*.96+min(.1,delta)*.04
 if(t>2&&avg>.04&&quality>.68){quality-=.12;taille();avg=.022}
 nImage++;const garde=mode==='lab'&&nImage%3!==0&&!(lab===1);L.debut(garde);normal();g.lineCap=g.lineJoin='round'
 if(mode==='fun')carnival(dt);if(mode==='ball')ball(dt);if(mode==='lab'){cabinet(dt);instrument(dt,garde)}if(mode==='iris')iris(dt)
 rendre(dt)
}

function ouvrir(id,o={}){
 if(!L){L=LUMIERE.creer(cv,{photo:true});if(!L){showToast('Cette salle demande WebGL 2.');return}g=L.ctx;addEventListener('resize',()=>{if(ouvert){taille();if(mode==='fun')reset();if(mode==='lab')note()}})}
 // les gaz prennent la couleur de leurs raies (B4) ; Opale reste une invention
 if(typeof SPECTRE!=='undefined'&&!ouvrir.gaz){ouvrir.gaz=true;gases=gases.map(([n,a,b])=>{const c=SPECTRE.GAZ[n];if(!c)return [n,a,b];const h=Math.round(SPECTRE.teinte(c));return [n,h,(h+40)%360]})}
 mode=id;ouvert=true;cv.hidden=false;L.effacer()
 held.clear();t=0;prev=-10;paused=auto=slow=false;blastAt=-5;streak=zap=rumble=phase=autoAt=0;parts=[];hits=[];quality=1;avg=.02;focus=null;repos=0
 regler(o);taille();if(mode==='fun')reset();note();wake();last=performance.now();requestAnimationFrame(draw)
}
function fermer(){if(!ouvert)return;ouvert=false;cv.hidden=true;$('foudreNote').textContent='';held.clear();if(humVol)humVol.gain.setTargetAtTime(0,ac.currentTime,.04);if(ac)ac.suspend();document.body.classList.remove('foudre-calme')}
function regler(o){
 if('eclat' in o)intensity=o.eclat
 if('son' in o){sound=!!o.son;if(sound&&ouvert)audio();if(bus)bus.gain.setTargetAtTime(sound?.36:0,ac.currentTime,.03)}
}
function pause(b){held.clear();if(ac){if(b)ac.suspend();else if(sound&&ouvert)ac.resume()}}
addEventListener('keydown',e=>{if(!ouvert)return;if(e.key==='Escape')fermerSalle();if(e.key===' '&&e.target===document.body){e.preventDefault();if(mode==='fun')overload();else zap=1}})
addEventListener('pointerdown',()=>{if(ouvert)wake()},true)
return {ouvrir,fermer,regler,pause,commandes,
 ralenti:{lire:()=>slow,ecrire:v=>{slow=!!v},dispo:()=>ouvert&&mode==='lab'}}
})();
