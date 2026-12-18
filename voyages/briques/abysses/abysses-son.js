// Abysses — son (hydrophone, facultatif, muet au départ) : Web Audio pur, aucun fichier.
// Contexte et interrupteur (AC, master, sndOn, sndToggle), notes d'émission (ping), vibration (haptic),
// puis la musique de bord : bus d'eau et grondement de coque (soundSpace), notes (soundLine) et phrases par lieu (music).
// Dépend de : abysses-outils.js ; lit à l'exécution l'état du voyage (site, paused, velocity, cast…).
'use strict';

let AC=null, master=null, sndOn=false;
function sndToggle(){
  if(!AC){
    try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
    master=AC.createGain();master.gain.value=0;
    const sr=AC.sampleRate|0,len=sr*6,buf=AC.createBuffer(1,len,sr),d=buf.getChannelData(0);let l=0;
    for(let i=0;i<len;i++){l=(l+0.02*(Math.random()*2-1))/1.02;d[i]=l*3.2;}       // bruit brun
    for(let i=0;i<sr;i++){const k=i/sr;d[i]=d[i]*k+d[len-sr+i]*(1-k);}            // raccord de boucle
    const src=AC.createBufferSource();src.buffer=buf;src.loop=true;src.loopEnd=(len-sr)/sr;
    const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=360;
    const g=AC.createGain();g.gain.value=0.31;src.connect(lp);lp.connect(g);g.connect(master);soundSpace(src);src.start();
  }
  sndOn=!sndOn;if(AC.state==='suspended')AC.resume();
  master.gain.setTargetAtTime(sndOn?0.5:0,AC.currentTime,0.8);$('bSnd').classList.toggle('on',sndOn);
}
function ping(f,v){ // note très douce accompagnant une émission lumineuse
  if(!sndOn||!AC||paused)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
  o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.1);g.gain.exponentialRampToValueAtTime(0.0001,t+3.4);
  o.connect(g);g.connect(master);g.connect(wetBus);o.start(t);o.stop(t+3.6);
}
function haptic(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}

let scheduleMusic=0,vol=.5;
let wetBus,waterMotor,motorPitch,motorLevel,motorLow,propBeat,stereoMotor;
let nextWake=0,nextVoice=0,phrase=0,lastPart=null,lastEcho=-1;
function soundSpace(source){
 const c=AC,lim=c.createDynamicsCompressor();
 lim.threshold.value=-16;lim.knee.value=12;lim.ratio.value=5;lim.attack.value=.009;lim.release.value=.43;
 master.connect(lim);lim.connect(c.destination);
 wetBus=c.createGain();wetBus.gain.value=.18;
 for(let k of [-1,1]){
  let tail=c.createDelay(1.7),g=c.createGain(),low=c.createBiquadFilter(),pan=c.createStereoPanner?.();
  tail.delayTime.value=k<0?.537:.791;g.gain.value=.38;low.frequency.value=1420;
  wetBus.connect(tail);tail.connect(low);low.connect(g);g.connect(tail);
  if(pan){pan.pan.value=k*.76;low.connect(pan);pan.connect(master)}else low.connect(master)
 }
 waterMotor=c.createGain();motorLow=c.createBiquadFilter();motorLow.type='bandpass';motorLow.frequency.value=92;motorLow.Q.value=.49;
 source.connect(motorLow);motorLow.connect(waterMotor);waterMotor.gain.value=.01;
 stereoMotor=c.createStereoPanner?.();if(stereoMotor){waterMotor.connect(stereoMotor);stereoMotor.connect(master)}else waterMotor.connect(master);
 motorPitch=c.createOscillator();motorPitch.frequency.value=38;
 propBeat=c.createOscillator();propBeat.frequency.value=2;
 motorLevel=c.createGain();motorLevel.gain.value=.001;motorPitch.connect(motorLevel);motorLevel.connect(master);
 let wob=c.createGain();wob.gain.value=.47;propBeat.connect(wob);wob.connect(motorPitch.frequency);
 motorPitch.start();propBeat.start()
}
function soundLine(f,end,level,at,rise,len,where){
 let o=AC.createOscillator(),gain=AC.createGain(),pan=AC.createStereoPanner?.();
 o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(end,at+len*.76);
 gain.gain.setValueAtTime(.00001,at);gain.gain.linearRampToValueAtTime(level,at+rise);gain.gain.exponentialRampToValueAtTime(.00001,at+len);
 o.connect(gain);let out=gain;if(pan){pan.pan.value=clamp(where,-1,1);gain.connect(pan);out=pan}
 out.connect(master);out.connect(wetBus);
 o.start(at);o.stop(at+len+.09)
}
function music(){
 if(!AC||!sndOn)return;
 let t=AC.currentTime,w=v3.len(velocity),m=site.dream?stamp():site.i,k=rail?leg:site.i;
 if(t>nextWake){
  nextWake=t+.105;
  let force=clamp(.65*w+abs(turn)*.31,0,1.3);
  motorPitch.frequency.setTargetAtTime(36+28*force,t,.33);propBeat.frequency.setTargetAtTime(2+4*force,t,.45);
  motorLevel.gain.setTargetAtTime(.013+.047*force,t,.3);
  waterMotor.gain.setTargetAtTime(.03+.39*force,t,.32);motorLow.frequency.setTargetAtTime(77+285*force,t,.49);
  if(stereoMotor)stereoMotor.pan.setTargetAtTime(clamp(-turn,-1,1),t,.39)
 }
 if(pod.length&&t>nextVoice&&v3.dist(cam.P,pod[0].p)<34){
  nextVoice=t+51;
  let p=project(pod[0].p),dir=p?p[0]*2-1:0;
  for(let i=0;i<5;i++){
   soundLine(640,125,.025,t+.66*i,.009,.18,dir);
   soundLine(1420,740,.01,t+.66*i+.05,.004,.094,dir)
  }
  soundLine(75,47,.043,t,1.7,7,-dir)
 }
 if(k!==lastPart){phrase=0;lastPart=k}
 const dream=site.dream||site.i===2;
 let base=55*pow(2,[0,3,-2,7,5,0,-5,3,7,-2,-5,0,5,3,0][m]/12);
 let seq=[0,7,12,14,15,19,22,26],nth=j=>base*pow(2,seq[wrap(j,8)]/12);
 if(site.dream&&rail&&elapsed>=score[m].peak-1.6&&elapsed<score[m].peak+2&&lastEcho!==leg){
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
