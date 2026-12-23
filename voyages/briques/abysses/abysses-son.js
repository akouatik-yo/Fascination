// Abysses — son (hydrophone, facultatif, muet au départ) : Web Audio pur, aucun fichier.
// Contexte et interrupteur (AC, master, sndOn, sndToggle), notes d'émission (ping, cristal), vibration (haptic),
// puis la musique de bord : lit d'eau qui suit la profondeur, grondement de coque (soundSpace), notes (soundLine),
// phrases par lieu (music), cétacés (codas de clics et chants), plancton cristallin, et les évènements ponctuels
// des expériences (SON.evenement). Toute la sortie passe par la sortie audio commune (../son/sortie.js : compresseur,
// limiteur, plafond doux) ; la réverbération est celle du préréglage « Sous la mer » de cette sortie.
// Dépend de : abysses-outils.js, ../son/sortie.js (SORTIE_AUDIO, facultatif : repli sur un compresseur) ;
// lit à l'exécution l'état du voyage (site, paused, velocity, cast, dir, lampEff…).
'use strict';

let AC=null, master=null, sndOn=false;
let sortieSon=null,conv=null,wetOut=null,bruitBlanc=null,nappe=null;
let nextCreak=0,nextChime=0,voixActives=0,obscurSince=-99,lieu=null,lieuEnd=0,lieuPart=null;

// ───── construction du graphe ─────
// source → master (volume et silence) → sortie commune (compresseur, limiteur, plafond) → haut-parleurs
// notes et cétacés → wetBus (départs de réverbération) → convolution « Sous la mer » → master
function sonInit(){
  const c=AC,sr=c.sampleRate|0;
  master=c.createGain();master.gain.value=0;
  if(typeof SORTIE_AUDIO!=='undefined'){
    sortieSon=SORTIE_AUDIO.creer(c,{reglages:{compresseur:50,ajustement:-3}});
    master.connect(sortieSon.entree);
  }else{ // repli : le compresseur d'origine, sans le reste de la chaîne
    const lim=c.createDynamicsCompressor();lim.threshold.value=-16;lim.knee.value=12;lim.ratio.value=5;lim.attack.value=.009;lim.release.value=.43;
    master.connect(lim);lim.connect(c.destination);
  }
  // bruit blanc (clics, souffles), tiré une fois
  bruitBlanc=c.createBuffer(1,sr,sr);const w=bruitBlanc.getChannelData(0);
  for(let i=0;i<sr;i++)w[i]=Math.random()*2-1;
  soundSpace();
}
function soundSpace(){
 const c=AC;
 // réverbération sous-marine : réponse calculée de la sortie commune (prédélai long, aigus éteints, traîne sombre)
 wetBus=c.createGain();wetBus.gain.value=.18;
 conv=c.createConvolver();
 if(typeof SORTIE_AUDIO!=='undefined')conv.buffer=SORTIE_AUDIO.reponse(c,'sous-la-mer');
 else{const n=(c.sampleRate*3)|0,b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const q=b.getChannelData(ch);let lp=0;for(let i=0;i<n;i++){lp+=.12*((Math.random()*2-1)-lp);q[i]=lp*Math.exp(-i/(c.sampleRate*.6))*1.6;}}conv.buffer=b;}
 wetOut=c.createGain();wetOut.gain.value=3.4;wetBus.connect(conv);conv.connect(wetOut);wetOut.connect(master);
 // le lit : eau qui suit la profondeur, souffle, pression sur la note du lieu, grondement de poussée (brique ../son/nappe.js)
 if(typeof NAPPE!=='undefined')nappe=NAPPE.creer(c,{destination:master});
}
function sndToggle(){
  if(!AC){
    try{AC=new (window.AudioContext||window.webkitAudioContext)({latencyHint:0.12});}catch(e){return;}
    sonInit();
  }
  sndOn=!sndOn;if(AC.state==='suspended')AC.resume();
  master.gain.setTargetAtTime(sndOn?0.5:0,AC.currentTime,0.8);$('bSnd').classList.toggle('on',sndOn);
  if(!sndOn)setTimeout(()=>{if(!sndOn&&AC&&AC.state==='running')AC.suspend()},3500); // coupé : le contexte s'endort (batterie) ; le prochain sndToggle le réveille
}

// ───── briques de timbre ─────
// route un nœud vers le mixage : panoramique, et départ de réverbération (wet : 0 = sec, 1 = comme les notes d'origine)
// niv : multiplicateur de niveau (les évènements des expériences sont réglés 3 fois plus haut que les notes d'émission)
function envoyer(node,where,wet,niv){
  let out=node;
  if(niv!==1){const n=AC.createGain();n.gain.value=niv||EVG;node.connect(n);out=n}
  const pan=AC.createStereoPanner?.();
  if(pan){pan.pan.value=clamp(where||0,-1,1);out.connect(pan);out=pan}
  out.connect(master);
  if(wet){const w=AC.createGain();w.gain.value=wet;out.connect(w);w.connect(wetBus)}
}
const EVG=3,VOIX_MAX=110; // au-delà, les petits sons (gouttes, clics, craquements) sont abandonnés
function voix(o,fin){ // compte les sources vivantes : on laisse tomber les petits sons quand la scène est déjà chargée
  voixActives++;o.onended=()=>{voixActives--};o.stop(fin)
}
function oscill(type,f,t,fin){const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.start(t);voix(o,fin);return o}
function courbe(g,t,attaque,pic,chute){g.gain.value=.00001;g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(pic,t+attaque);g.gain.exponentialRampToValueAtTime(.00001,t+attaque+chute)}
function bruitSource(t,dur,off){const s=AC.createBufferSource();s.buffer=bruitBlanc;s.loop=true;s.start(t,off==null?Math.random()*.5:off);voixActives++;s.onended=()=>{voixActives--};s.stop(t+dur);return s}

function ping(f,v,where){ // note très douce accompagnant une émission lumineuse
  if(!sndOn||!AC||paused)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
  o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.1);g.gain.exponentialRampToValueAtTime(0.0001,t+3.4);
  o.connect(g);envoyer(g,where==null?(Math.random()-.5)*.4:where,1,1);o.start(t);voix(o,t+3.6);
  const p=AC.createOscillator(),pg=AC.createGain();           // un partiel de verre, très bref
  p.type='sine';p.frequency.value=f*2.7565;courbe(pg,t,.012,v*.1,.7);p.connect(pg);envoyer(pg,where,1,1);p.start(t);voix(p,t+.85);
}
function haptic(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}

// goutte de verre : fondamentale, partiel inharmonique et pointe très brève ; sert au plancton et aux étincelles
function cristal(f,v,where,at){
  if(!AC||voixActives>VOIX_MAX)return;const t=at==null?AC.currentTime:at;
  for(const [r,a,d] of [[1,1,1.25],[2.7565,.22,.38],[5.4,.07,.13]]){
    const o=oscill('sine',f*r,t,t+d+.05),g=AC.createGain();courbe(g,t,.003,v*a,d);o.connect(g);envoyer(g,where,1.3);
  }
}

let scheduleMusic=0,vol=.5;
let wetBus;
let nextWake=0,nextVoice=0,phrase=0,lastPart=null,lastEcho=-1;
function soundLine(f,end,level,at,rise,len,where){
 let o=AC.createOscillator(),gain=AC.createGain(),pan=AC.createStereoPanner?.();
 o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(end,at+len*.76);
 gain.gain.setValueAtTime(.00001,at);gain.gain.linearRampToValueAtTime(level,at+rise);gain.gain.exponentialRampToValueAtTime(.00001,at+len);
 o.connect(gain);let out=gain;if(pan){pan.pan.value=clamp(where,-1,1);gain.connect(pan);out=pan}
 out.connect(master);out.connect(wetBus);
 o.start(at);o.stop(at+len+.09)
}

// ───── cétacés ─────
// un clic de cachalot : bruit en bande étroite très bref et un « toc » sinusoïdal, avec beaucoup de réverbération (l'écho du large)
function clic(t,where,v){
  if(!AC||voixActives>VOIX_MAX)return;
  const s=bruitSource(t,.12),b=AC.createBiquadFilter(),g=AC.createGain();
  b.type='bandpass';b.frequency.value=2300+Math.random()*900;b.Q.value=1.3;courbe(g,t,.0015,v,.05);s.connect(b);b.connect(g);envoyer(g,where,2.2);
  const o=oscill('sine',980+Math.random()*180,t,t+.1),og=AC.createGain();courbe(og,t,.002,v*.55,.06);o.connect(og);envoyer(og,where,2.2);
}
// un chant long : triangle voilé (passe-bas), vibrato lent, glissé ascendant puis descendant, deuxième harmonique douce
function chant(t,where,f0,len,v){
  if(!AC)return;
  const o=oscill('triangle',f0,t,t+len+.2),h=oscill('sine',f0*2,t,t+len+.2),vib=AC.createOscillator(),vg=AC.createGain(),vh=AC.createGain();
  o.frequency.linearRampToValueAtTime(f0*1.42,t+len*.36);o.frequency.exponentialRampToValueAtTime(f0*.72,t+len);
  h.frequency.linearRampToValueAtTime(f0*2.84,t+len*.36);h.frequency.exponentialRampToValueAtTime(f0*1.44,t+len);
  vib.frequency.value=4.1+Math.random()*1.6;vg.gain.value=f0*.017;vh.gain.value=f0*.034;vib.connect(vg);vib.connect(vh);vg.connect(o.frequency);vh.connect(h.frequency);vib.start(t);vib.stop(t+len+.2);
  const lp=AC.createBiquadFilter(),g=AC.createGain(),hg=AC.createGain();lp.type='lowpass';lp.frequency.value=f0*3.2;hg.gain.value=.28;
  courbe(g,t,len*.34,v,len*.66);o.connect(lp);h.connect(hg);hg.connect(lp);lp.connect(g);envoyer(g,where,2);
}
// un groupe de cachalots passe : trois codas (séries de clics), un chant venu de loin, la présence grave d'avant
function cachalot(where,t){
  const rythmes=[[0,.2,.4,.92,1.12],[0,.31,.62,.93],[0,.17,.34,.51,1.08,1.25,1.42]];
  for(let g=0;g<3;g++){
    const r=rythmes[(g+phrase)%3],t0=t+g*3.1;
    r.forEach((d,j)=>clic(t0+d,clamp(where*(1-.28*g)+.07*j,-1,1),.03*(.65+.35*sin(j*2.7+g))));
  }
  chant(t+1.8,-where*.6,150+Math.random()*60,9.5,.026);
  chant(t+8.7,where,205+Math.random()*50,7.5,.016);
  soundLine(75,47,.043,t,1.7,7,-where);
}

// ───── plancton, craquements, pression ─────
const PENTA=[0,2,4,7,9,12,14];
function noteDuLieu(){return 55*pow(2,semiDuLieu()/12)}
function plancton(where,v){ // une goutte de verre sur la gamme pentatonique du lieu, deux ou trois octaves au-dessus
  const f=noteDuLieu()*pow(2,PENTA[(Math.random()*PENTA.length)|0]/12)*(Math.random()<.45?16:8);
  cristal(f,v==null?.0065*(.6+.8*Math.random()):v,where==null?(Math.random()-.5)*1.5:where);
}
// un bruit blanc passé dans un filtre étroit perd presque toute son énergie : on la rend pour que v reste la crête voulue
const norme=(f,q)=>Math.sqrt(22050*q/(1.57*f))/3;
function craquement(t,where,v){ // la coque travaille : bruit en bande très étroite, balayée vers le bas
  if(!AC||voixActives>VOIX_MAX)return;
  const s=bruitSource(t,2),b=AC.createBiquadFilter(),g=AC.createGain(),f0=520+Math.random()*420;v*=norme(f0,26);
  b.type='bandpass';b.Q.value=26;b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f0*.74,t+1.2);
  g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(v,t+.05);g.gain.linearRampToValueAtTime(v*.2,t+.3);g.gain.linearRampToValueAtTime(v*.7,t+.42);g.gain.exponentialRampToValueAtTime(.00001,t+1.3);
  s.connect(b);b.connect(g);envoyer(g,where,.9);
}
function bulles(t,n,v,where){ // une brassée de bulles : petits sinus qui montent
  for(let i=0;i<n;i++){
    const at=t+Math.random()*(.12+n*.05),f=380+Math.random()*700,o=oscill('sine',f,at,at+.14),g=AC.createGain();
    o.frequency.exponentialRampToValueAtTime(f*(1.7+Math.random()),at+.07);courbe(g,at,.004,v*(.5+Math.random()*.5),.07);o.connect(g);envoyer(g,where==null?(Math.random()-.5)*1.2:where,.8);
  }
}

// ───── lieux (ambiances) et évènements ponctuels ─────
// lp : multiplicateur du filtre de l'eau ; niveau : de l'eau ; grave : de la pression ; semi : note de base (demi-tons depuis le la grave) ; wet : réverbération
const LIEU_DEFAUT={lp:1,niveau:1,grave:1,semi:null};
const LIEUX={
 surface:{lp:2.1,niveau:.7,grave:.2,semi:7},
 saumure:{lp:.55,niveau:1.12,grave:1.7,semi:-7},
 'chute-baleine':{lp:.72,niveau:.9,grave:1.2,semi:-12},
 eponges:{lp:1.25,niveau:.75,grave:.6,semi:3},
 fosse:{lp:.45,niveau:.85,grave:2.1,semi:-17}
};
function lieuCourant(t){if(lieu&&t>lieuEnd)lieu=null;return lieu||LIEU_DEFAUT}
function semiDuLieu(){
  const L=lieuCourant(AC?AC.currentTime:0);if(L.semi!=null)return L.semi;
  if(site&&site.son&&site.son.semi!=null)return site.son.semi;
  const m=site.dream?stamp():site.i,T=[0,3,-2,7,5,0,-5,3,7,-2,-5,0,5,3,0];return T[wrap(m,T.length)];
}
function fixerLieu(nom,duree){lieu=LIEUX[nom]||null;lieuEnd=AC.currentTime+(duree||75)}
function panDe(p){ // -1..1 ; un nombre, [x,y] en fractions d'écran (0..1), un point du monde [x,y,z], un objet avec pos/p/x
  if(p==null)return 0;
  if(typeof p==='number')return clamp(p,-1,1);
  if(Array.isArray(p)){
    if(p.length>=3){const q=project(p);return q?clamp(q[0]*2-1,-1,1):0}
    return clamp(p[0]*2-1,-1,1);
  }
  if(typeof p==='object'){if(p.pos)return panDe(p.pos);if(p.p)return panDe(p.p);if(typeof p.x==='number')return clamp(p.x*2-1,-1,1)}
  return 0;
}
// un accord de verre frotté : harmoniques d'une même fondamentale, attaque lente, légers battements
function accordVerre(t,racine,rangs,v,attaque,chute,where){
  rangs.forEach((r,i)=>{
    const f=racine*r;for(const dt of [-1.1,1.3]){
      const o=oscill('sine',f+dt*(1+i*.3),t,t+attaque+chute+.2),g=AC.createGain();courbe(g,t,attaque,v/(1+i*.35),chute);o.connect(g);envoyer(g,where+(i-rangs.length/2)*.2,1.2);
    }
  });
}
// pression : un grondement grave qui s'installe (sinus et harmoniques audibles sur une tablette)
function pression(t,f0,v,attaque,chute,f1){
  for(const [r,a] of [[1,1],[2,.55],[3,.3]]){
    const o=oscill('sine',f0*r,t,t+attaque+chute+.2),g=AC.createGain();if(f1)o.frequency.exponentialRampToValueAtTime(f1*r,t+attaque+chute);
    courbe(g,t,attaque,v*a,chute);o.connect(g);envoyer(g,0,.5);
  }
}
function declic(t,v,f){ // le claquement d'un relais
  const s=bruitSource(t,.05),h=AC.createBiquadFilter(),g=AC.createGain();h.type='highpass';h.frequency.value=f||2400;courbe(g,t,.0008,v,.014);s.connect(h);h.connect(g);envoyer(g,0,.4);
}
function souffle(t,f,q,v,attaque,chute,where){ // un souffle en bande étroite (audible sur une tablette, contrairement au grondement) qui se lève puis retombe
  const s=bruitSource(t,attaque+chute+.2),b=AC.createBiquadFilter(),g=AC.createGain();b.type='bandpass';b.frequency.value=f;b.Q.value=q;
  courbe(g,t,attaque,v*norme(f,q),chute);s.connect(b);b.connect(g);envoyer(g,where||0,.6);
}
const EVT={
 'surface':(t)=>{ // la fenêtre de lumière : clapotis et un voile aigu qui tremble, tout cela à travers la surface
  fixerLieu('surface',28);
  const b=bruitSource(t,24),bp=AC.createBiquadFilter(),g=AC.createGain();bp.type='bandpass';bp.frequency.value=420;bp.Q.value=.7;
  g.gain.setValueAtTime(.00001,t);for(let i=1;i<=8;i++)g.gain.linearRampToValueAtTime(.018+.03*Math.random(),t+i*1.6);g.gain.linearRampToValueAtTime(.00001,t+23.5);
  b.connect(bp);bp.connect(g);envoyer(g,0,.3);
  accordVerre(t,261.63,[1,1.5,2,3],.0028,3.5,17,0);
  for(let i=0;i<14;i++){const at=t+Math.random()*16;const s=bruitSource(at,.08),f=AC.createBiquadFilter(),q=AC.createGain();f.type='bandpass';f.frequency.value=900+Math.random()*700;f.Q.value=3;courbe(q,at,.006,.016,.05);s.connect(f);f.connect(q);envoyer(q,(Math.random()-.5)*1.4,.5)}
  bulles(t+.3,9,.018,0);
 },
 'descente':(t)=>{ // 52 s : l'eau se referme, le bruit clair s'éteint, la pression monte, la coque craque ; les rouges s'éteignent en premier (un accord qui se voile)
  fixerLieu('surface',9);
  const D=52,b=bruitSource(t,D+1),lp=AC.createBiquadFilter(),g=AC.createGain();
  lp.type='lowpass';lp.frequency.setValueAtTime(5200,t);lp.frequency.exponentialRampToValueAtTime(240,t+D);lp.Q.value=.6;
  g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(.07,t+3);g.gain.exponentialRampToValueAtTime(.002,t+D);
  b.connect(lp);lp.connect(g);envoyer(g,0,.3);
  bulles(t,16,.018);bulles(t+9,7,.012);
  pression(t,110,.036,28,24,41);
  const racine=noteDuLieu()*4;accordVerre(t+4,racine,[1,1.5,2,2.5],.004,6,34,0);
  [17,29,41].forEach((d,i)=>craquement(t+d,(i-1)*.6,.012+.006*i));
 },
 'phares-eteints':(t,where)=>{ // thump du relais, le noir se fait, l'eau se tait
  const o=oscill('sine',150,t,t+.5),g=AC.createGain();o.frequency.exponentialRampToValueAtTime(42,t+.2);courbe(g,t,.003,.1,.3);o.connect(g);envoyer(g,0,.6);
  declic(t,.022);declic(t+.09,.01,1800);
  pression(t+.1,92,.03,.1,1.4,58);obscurSince=t;
 },
 'phares-allumes':(t)=>{
  const o=oscill('sine',62,t,t+.9),g=AC.createGain();o.frequency.exponentialRampToValueAtTime(196,t+.5);courbe(g,t,.2,.05,.6);o.connect(g);envoyer(g,0,.8);
  declic(t,.02);declic(t+.35,.012,1800);cristal(noteDuLieu()*16,.016,0,t+.5);cristal(noteDuLieu()*24,.011,0,t+.62);obscurSince=-99;
 },
 'sonar':(t,where)=>{ // un bip bref, puis le retour du large, plus faible, plus sourd
  for(const [d,v,f] of [[0,.09,1950],[1.15,.035,1620],[2.6,.014,1400]]){
    const o=oscill('sine',f,t+d,t+d+.5),g=AC.createGain();o.frequency.exponentialRampToValueAtTime(f*.82,t+d+.14);courbe(g,t+d,.004,v,.16);o.connect(g);envoyer(g,where*(1-.4*d/2.6),2.2);
  }
 },
 'alarme':(t,where)=>{ // l'Atolla s'allume : trois chants montants, puis une réponse très loin
  for(let i=0;i<3;i++){
    const at=t+i*.17,o=oscill('triangle',420+i*30,at,at+.2),g=AC.createGain();o.frequency.exponentialRampToValueAtTime(920+i*60,at+.11);courbe(g,at,.01,.045,.13);o.connect(g);envoyer(g,where,1);
  }
  cristal(noteDuLieu()*16,.011,-where,t+1.4);cristal(noteDuLieu()*16*1.5,.008,-where*.8,t+1.6);
 },
 'plancton':(t,where)=>plancton(where),
 'etincelles':(t,where)=>{ // une pluie : une dizaine de gouttes en 1,4 s
  const n=7+((Math.random()*6)|0),base=noteDuLieu()*16;
  for(let i=0;i<n;i++)cristal(base*pow(2,PENTA[(Math.random()*PENTA.length)|0]/12),.007,clamp(where+(Math.random()-.5)*.9,-1,1),t+Math.random()*1.4);
 },
 'cachalot':(t,where)=>cachalot(where,t),
 'pic':(t,where)=>{ // l'écho du pic d'un songe : sept notes qui descendent dans l'eau
  const base=noteDuLieu(),m=site.dream?stamp():0;
  for(let j=0;j<7;j++){const f=base*pow(2,[0,7,12,14,15,19,22,26][wrap((m%2?7-j:j)+2,8)]/12)*2;soundLine(f,f*1.003,.027,t+.27*j,.09,4.7,(j-3)*.28)}
 },
 'arrivee':(t,where)=>{ // une arrivée d'escale : deux sinus (note et quinte) qui se lèvent lentement
  const f=noteDuLieu()*2;for(const r of [1,1.5]){const o=oscill('sine',f*r,t,t+9),g=AC.createGain();courbe(g,t,2.2,.02,5.5);o.connect(g);envoyer(g,where,1.4)}
 },
 'tic':(t)=>{ // le compte à rebours des phares : une goutte de verre de plus en plus grave, et un tic sec
  const f=noteDuLieu()*(6+ticChiffre*1.5);cristal(f,.02,0,t);declic(t,.012,3200);
 },
 'bulles':(t,where)=>bulles(t,10,.02,where),
 'craquement':(t,where)=>craquement(t,where,.03),
 'saumure':(t,where)=>{ // le lac : un bourdon dense, deux voix à 0,6 Hz de battement, des suintements de gaz qui montent
  fixerLieu('saumure',75);
  const f=noteDuLieu()*2;for(const dt of [0,.6]){const o=oscill('sine',f+dt,t,t+20),g=AC.createGain();courbe(g,t,3.4,.032,14);o.connect(g);envoyer(g,dt?.3:-.3,1.3)}
  pression(t,f/2,.028,4,14);souffle(t+1,210,6,.05,4,12);
  for(let i=0;i<6;i++)bulles(t+2.5+i*2.3+Math.random(),2,.016,(Math.random()-.5)*1.2);
 },
 'chute-baleine':(t,where)=>{ // une carcasse tombe : un long chant qui s'éloigne, le poids qui s'installe, des os qui travaillent
  fixerLieu('chute-baleine',75);
  chant(t+.4,-.4,310,11,.034);chant(t+15,.5,255,9,.02);
  pression(t,52,.034,3,18,38);
  [6,13,22,31].forEach((d,i)=>craquement(t+d,(i%2?1:-1)*.5,.008+.004*i));
 },
 'eponges':(t,where)=>{ // un bosquet de verre : harmoniques 4 à 9 d'une même note, attaque de trois secondes, quelques coups de verre
  fixerLieu('eponges',75);
  accordVerre(t,noteDuLieu()*2,[4,5,6,7,9],.0032,3.2,15,0);
  for(let i=0;i<5;i++)cristal(noteDuLieu()*pow(2,PENTA[(Math.random()*PENTA.length)|0]/12)*16,.0052,(Math.random()-.5)*1.5,t+3+i*2.6+Math.random());
 },
 'fosse':(t,where)=>{ // la fosse : un grondement, la coque qui grince, presque rien d'autre
  fixerLieu('fosse',75);
  pression(t,36,.055,1.2,10,30);pression(t+.5,53,.032,3,12);
  [7,19,34].forEach((d,i)=>craquement(t+d,(i-1)*.7,.026+.006*i));
  souffle(t,230,5,.05,3,9);
 }
};
const ALIAS_SONS={'lac':'saumure','lac-de-saumure':'saumure','chute':'chute-baleine','baleine':'chute-baleine','eponge':'eponges','eponges-de-verre':'eponges','foret-d-eponges':'eponges','extinction':'phares-eteints','noir':'phares-eteints','allumage':'phares-allumes','phares':'phares-allumes','etincelle':'plancton','cachalots':'cachalot','alerte':'alarme','atolla':'alarme','fond':'fosse','abysse':'fosse','plongee':'descente','arrive':'arrivee','bulle':'bulles','craque':'craquement'};
// Intervalle minimal entre deux jouées d'un même évènement (secondes) : l'expérience et ce fichier peuvent tous deux le déclencher
const ECART={tic:.5,descente:40,surface:30,saumure:30,'chute-baleine':30,eponges:30,fosse:30,'phares-eteints':4,'phares-allumes':4,cachalot:20};
const dernier={};
// Lieux reconnus à leur nom : l'évènement part tout seul à l'arrivée de l'escale (pas besoin que l'expérience l'appelle)
const LIEUX_AUTO=[[/descente/i,'descente'],[/saumure/i,'saumure'],[/baleine/i,'chute-baleine'],[/[ée]ponges/i,'eponges'],[/fosse/i,'fosse']];
let phareEteint=null,ticChiffre=0,ticVu='';
const SON={
 noms:Object.keys(EVT),
 // joue le son ponctuel d'une expérience ou d'un lieu ; position : -1..1, [x,y] en fractions d'écran, point du monde ou objet (pos, p, x). Sans effet si le son est coupé.
 evenement(nom,position){
  if(!AC||!sndOn||paused)return false;
  let n=String(nom||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\s_']+/g,'-');n=ALIAS_SONS[n]||n;
  const f=EVT[n];if(!f)return false;
  const t0=AC.currentTime;if(t0-(dernier[n]==null?-99:dernier[n])<(ECART[n]||.25))return false;dernier[n]=t0;
  try{f(AC.currentTime+.02,panDe(position));return true}catch(e){return false}
 },
 // fixe l'ambiance d'un lieu (surface, saumure, chute-baleine, eponges, fosse) ou la rend par défaut (nom absent)
 lieu(nom,duree){if(!AC)return;if(nom&&LIEUX[nom])fixerLieu(nom,duree);else lieu=null},
 etat:()=>({actif:sndOn,voix:voixActives,lieu:lieu?Object.keys(LIEUX).find(k=>LIEUX[k]===lieu):null,note:AC?noteDuLieu():0})
};

function music(){
 if(!AC||!sndOn)return;
 let t=AC.currentTime,w=v3.len(velocity),m=site.dream?stamp():site.i,k=rail?leg:site.i;
 const L=lieuCourant(t);
 if(t>nextWake){
  nextWake=t+.105;
  // le lit d'eau suit la profondeur (plus on descend, plus il s'assourdit) ; un creux de sept secondes quand les phares s'éteignent
  const prof=clamp((dir.depth||0)/6000,0,1),creux=clamp(1-(t-obscurSince)/7,0,1),noir=clamp(1-lampEff,0,1);
  if(nappe)nappe.regler({profondeur:prof,poussee:clamp(.65*w+abs(turn)*.31,0,1.3),virage:turn,note:noteDuLieu(),creux,eau:L.lp,niveau:L.niveau,grave:L.grave*(1+.4*noir)});
  // plancton cristallin : plus de gouttes quand l'eau est vivante, quand on va vite, et surtout quand les phares sont éteints
  if(t>nextChime){
   const taux=.105*(.35+4*(dir.sparkRate||0)+1.2*w)*(.5+1.3*noir);
   if(Math.random()<Math.min(.3,taux)){plancton();nextChime=t+.18}
  }
  if(t>nextCreak){
   if(nextCreak>0&&prof>.12&&!paused)craquement(t+.1,(Math.random()-.5)*1.6,.008+.014*prof);
   nextCreak=t+(24+Math.random()*36)*(1.5-prof);
  }
 }
 if(pod.length&&t>nextVoice&&v3.dist(cam.P,pod[0].p)<34){
  nextVoice=t+51;
  let p=project(pod[0].p);
  cachalot(p?p[0]*2-1:0,t);
 }
 if(k!==lastPart){
  phrase=0;lastPart=k;
  for(const [re,ev] of LIEUX_AUTO)if(re.test(site.name||'')&&(elapsed<20||!rail))SON.evenement(ev,0);
 }
 // le compte à rebours du noir habité (#count : 5, 4, 3, 2, 1)
 { const c=document.getElementById('count'),txt=c?c.textContent.trim():'';
  if(txt!==ticVu){ticVu=txt;if(/^[1-5]$/.test(txt)){ticChiffre=+txt;SON.evenement('tic',0)}} }
 // les phares s'éteignent ou se rallument (par le noir de l'escale ou par le bouton) : un relais, puis le creux
 { const e=lampEff<.25?true:lampEff>.5?false:phareEteint;
  if(phareEteint!==null&&e!==phareEteint)SON.evenement(e?'phares-eteints':'phares-allumes',0);
  phareEteint=e; }
 const dream=site.dream||site.i===2;
 let base=noteDuLieu();
 let seq=[0,7,12,14,15,19,22,26],nth=j=>base*pow(2,seq[wrap(j,8)]/12);
 if(site.dream&&rail&&score[m]&&elapsed>=score[m].peak-1.6&&elapsed<score[m].peak+2&&lastEcho!==leg){
   lastEcho=leg;
   for(let j=0;j<7;j++){
    let f=nth((m%2?7-j:j)+2)*2;
    soundLine(f,f*1.003,.027,t+.27*j,.09,4.7,(j-3)*.28)
   }
 }
 if(t<scheduleMusic)return;
 scheduleMusic=t+(dream?4.7+.23*(m%4):7.9);
 let i=phrase++%8,n=[0,4,1,3,5,2,1,0][i],note=nth(n%2);
 soundLine(note,note*.992,.051,t,2.4,11,-.23);
 if(site.i!==3){
  let x=fish.show?clamp(v3.dot(v3.sub(fish.pos,cam.P),cam.R)/10,-.82,.82):sin(t*.19)*.64;
  let a=nth((n+m)%5+2);
  soundLine(a,a*.997,.035,t+.4,1.48,8.5,x);
  soundLine(1.502*a,1.498*a,.017,t+.98,1.95,6,-x);
  if(dream){
   let count=2+m%4,interval=.37+m%3*.19;
   for(let j=0;j<count;j++){
    let f=nth(2+wrap(n+m+(m%2?1:-1)*j*(1+m%3),6))*2;
    soundLine(f,f*(.996+.01*sin(t)),.021,t+1.4+j*interval,.14,4.8,x*(1-2*j/count));
    soundLine(f*2.013,f*2.01,.0038,t+1.4+j*interval,.034,1.3,-x)
   }
  }
 }
}
