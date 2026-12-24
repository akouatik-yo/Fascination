// Abysses — état global : horloge et phares (time, lampU…), caméra (cam, camUpdate, follow, release, pick, project, relPt, relDir),
// pilotage (SUB, dir, keys, stick, pathAt), neige marine (snowUpdate), lueurs et étincelles (glow, spark, pushGlow, glowsUpdate, glowHooks),
// sillage lumineux du plancton (SILLAGE, sillageUpdate : piloté par FAUNE.sillage), réponse à l'eau (touchWater, answer)
// et état du voyage (site, shot, elapsed, quality, speed, bloom, mode… ; bookmark, recall ; stamp, shotLen).
// Dépend de : abysses-itineraire.js (sites), abysses-gl.js (gl), abysses-outils.js.
'use strict';

let time=0, lampU=1, lampUs=1, lampEff=1, paused=false;
const cam={P:[0,0,0],L:[0,0,-6],st:[0,0,0],F:[0,0,-1],R:[1,0,0],U:[0,1,0],fov:38*PI/180,tanH:0.34,aspect:1.6,zoom:1,zoomGoal:1,
  follow:null,yaw:0,pitch:0,dist:4,distGoal:4,offYaw:0,offPitch:0,offT:-99,focus:4.5,focusGoal:4.5,V:f32(16),Pm:f32(16),VP:f32(16)};
const lampPos=f32(6), lampCol=f32(6), lampAim=[0,0,-1];
// Commandes du bord (déclarées tôt : la caméra les lit à chaque image)
const SUB={thr:0,aim:false,panX:0,panY:0,ui:0};
const pool={}, animals=[], MEET={};
const dir={i:-1,t:0,step:null,acts:[],depth:520,d0:520,vy:0,lampAuto:1,lampGoal:1,star:null,focusW:0,focusGoal:0,hold:0,sparkRate:0.12};
let trim=0,rail=false,routeTime=0,rideStart=0,leg=0,manual=false,scatter=1,heading=0,turn=0,velocity=[0,0,0],cruise=.35;
const keys=new Set,stick=[[0,0],[0,0]],wrap=(x,m)=>(x%m+m)%m,deltaAng=a=>Math.atan2(sin(a),cos(a));
const pathAt=t=>t*.106+.24*sin(t*.042)+.24*sin(t*.021);
const AIR=60;
function follow(a){
 if(rail){stimulate(a);return}
 cam.recul=null;
 let v=v3.sub(a.pos,cam.P);
 cam.follow=a;cam.dist=v3.len(v);cam.distGoal=a.guide;cam.yaw=Math.atan2(v[0],-v[2]);cam.pitch=Math.asin(clamp(v[1]/Math.max(.01,cam.dist),-.99,.99));
 cam.offPitch=cam.offYaw=0;cam.zoomGoal=1;focused(a);pads();
}
function release(){
 if(!cam.follow)return;
 cam.follow=null;cam.offPitch=Math.asin(cam.F[1]);cam.offT=time;
 let h=Math.atan2(cam.F[0],-cam.F[2]);if(manual){heading=h;cam.offYaw=0}else cam.offYaw=h;
 focused();pads()
}
function headingVec(y,p){return [sin(y)*cos(p),sin(p),-cos(y)*cos(p)]}
function camUpdate(dt){
 festival=rail?sstep(0,17,elapsed)*sstep(64,46,elapsed):0;
 const P=cam.P,old=P.slice(),a=cam.follow;
 let yaw=0,pitch=0,bank=.009*sin(time*.27);
 const key=(a,b)=>+keys.has(a)-keys.has(b);
 cam.zoom=ease(cam.zoom,cam.zoomGoal,4,dt);
 if(rail){
  let t=routeTime;
  let f=sin(PI*elapsed/64)**2,sg=leg%2?1:-1;
  P[0]=.48*sin(.051*t)+.19*sin(.124*t)+f*sg*.34;P[1]=.22*sin(t*.087)+.085*sin(t*.22)+.142*f*cos(leg*2);P[2]=-pathAt(t);
  yaw=.05*sin(.047*t)+.026*sin(.107*t)-f*sg*.085;pitch=.044*sin(t*.094)-.006-.045*f*cos(leg*2);bank=.015*sin(.13*t)+.014*sg*f;
 }else if(a){
  cam.distGoal=clamp(cam.distGoal-SUB.thr*dt*1.6,a.minD,a.maxD);
  // recul lent (Stygiomedusa vue seule) : il s'arrête dès que l'on règle soi-même la distance
  if(a.recul&&single){const R=cam.recul;
   if(!R||R.a!==a){cam.recul={a,t:0,last:a.recul[0],stop:false};cam.distGoal=cam.dist=a.recul[0];}
   else if(!R.stop){if(Math.abs(cam.distGoal-R.last)>1e-4)R.stop=true;else{R.t+=dt;cam.distGoal=R.last=a.recul[0]+(a.recul[1]-a.recul[0])*sstep(3,a.recul[2],R.t);}}}
  cam.dist=ease(cam.dist,cam.distGoal,.86,dt);
  let desired=v3.sub(a.pos,v3.mul(headingVec(cam.yaw,cam.pitch),cam.dist));
  let move=v3.sub(desired,P),d=v3.len(move);
  for(let i=0;i<3;i++)P[i]+=move[i]*Math.min(1-Math.exp(-1.28*dt),dt*2/(d+.001));
  safe(P,old);
  const V=v3.norm(v3.sub(a.pos,P));yaw=Math.atan2(V[0],-V[2]);pitch=Math.asin(clamp(V[1],-.98,.98));
  cam.F=v3.norm(v3.lerp(cam.F,headingVec(yaw,pitch),1-Math.exp(-2.3*dt)));
 }else{
  let u=stick[0],v=stick[1],th=clamp(-u[1]+SUB.thr+key('w','s')+key('z','s'),-1,1);
  let side=clamp(u[0]+key('d','a')-Number(keys.has('q')),-1,1),lift=clamp(-v[1]+key('r','x'),-1,1);
  turn=ease(turn,manual?(v[0]+key('arrowright','arrowleft'))*.67:0,3.8,dt);
  heading=manual?heading+turn*dt:ease(deltaAng(heading),0,1.05,dt);
  if(!manual&&time-cam.offT>4){cam.offYaw=ease(deltaAng(cam.offYaw),0,.68,dt);cam.offPitch=ease(cam.offPitch,0,.68,dt)}
  trim=ease(trim,manual?0:1,1.64,dt);yaw=heading+cam.offYaw+trim*.095*sin(time*.116);pitch=cam.offPitch+.019*sin(time*.31)-trim*.106;
  bank-=turn*.062+side*.019;
  let drive=manual?th*1.36:holdSite?0:cruise+th*.83;
  let returning=!manual&&!holdSite&&abs(P[0])>1.3;
  let pass=0;
  if(returning){
    for(let tile of chunks.values())for(let [x,y,z,w,h] of tile.rocks){
     if(abs(z-P[2])<w+1.6&&abs(x-P[0])<w+1.9)pass=Math.max(pass,y+h+1.15)
    }
    drive*=.28
  }
  let dest=manual?[sin(yaw)*drive+cos(yaw)*side*.83,lift*.84+drive*sin(pitch),-cos(yaw)*drive+sin(yaw)*side*.83]:
    holdSite?[0,0,0]:[clamp((.69*sin(time*.09)-P[0])*.42,-.8,.8),clamp(((pass||.3*sin(time*.16))-P[1])*.45,-.62,.84),-drive];
  for(let i=0;i<3;i++)P[i]+=dt*ease(velocity[i],dest[i]+(i===1&&!holdSite?.018*cos(time*.56):0),2.65,dt);
  safe(P,old)
 }
 if(!a)cam.F=headingVec(yaw,pitch);
 for(let i=0;i<3;i++)velocity[i]=(P[i]-old[i])/Math.max(.0001,dt);
 dir.vy=velocity[1];cam.focus=ease(cam.focus,a?cam.dist:4.2,2,dt);
 const F=cam.F,r0=v3.norm(v3.cross(F,[0,1,0]));
 cam.R=v3.norm(v3.add(r0,v3.mul(v3.cross(r0,F),bank)));cam.U=v3.cross(cam.R,F);
 lookAt(cam.V,P,v3.add(P,F),cam.U);
 cam.tanH=Math.tan(.361)/cam.zoom*Math.max(1,1.29/cam.aspect);
 perspective(cam.Pm,2*Math.atan(cam.tanH),cam.aspect,.065,105);mul4(cam.VP,cam.Pm,cam.V);
 if(!SUB.aim){SUB.panX*=Math.exp(-1.6*dt);SUB.panY*=Math.exp(-1.6*dt)}
 let ld=v3.norm(v3.add(F,v3.add(v3.mul(cam.R,-Math.tan(SUB.panX)),v3.mul(cam.U,Math.tan(SUB.panY)))));
 for(let i=0;i<3;i++){
  lampAim[i]=ld[i];lampPos[i]=P[i]+cam.R[i]*.79-cam.U[i]*.46;lampPos[i+3]=P[i]-cam.R[i]*.79-cam.U[i]*.46;
  lampCol[i]=[2.17,2.1,2.03][i]*lampEff;lampCol[i+3]=[1.69,1.92,2.22][i]*lampEff
 }
}
function project(p){const m=cam.VP,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];if(w<=0.05)return null;
  return [(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*0.5+0.5,0.5-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*0.5,w];}
function pick(x,y){
  const W=canvas.clientWidth,H=canvas.clientHeight;let best=null,bd=1e9;
  for(const a of animals){if(!a.alive||!a.draw||a.vis<.06)continue;const s=project(a.pos);if(!s)continue;
    const rad=Math.max(46,a.pickR*H/(2*cam.tanH*s[2])*1.15);
    if(Math.hypot(s[0]*W-x,s[1]*H-y)<rad&&s[2]<bd){bd=s[2];best=a;}}
  return best;
}
function rayPoint(x,y,d){
  const W=canvas.clientWidth,H=canvas.clientHeight,nx=(x/W*2-1)*cam.tanH*cam.aspect,ny=(1-y/H*2)*cam.tanH;
  const v=v3.norm([cam.F[0]+cam.R[0]*nx+cam.U[0]*ny,cam.F[1]+cam.R[1]*nx+cam.U[1]*ny,cam.F[2]+cam.R[2]*nx+cam.U[2]*ny]);
  return [cam.P[0]+v[0]*d,cam.P[1]+v[1]*d,cam.P[2]+v[2]*d];
}
// Repère « à plat » de la caméra pour placer les rencontres (x : droite, y : haut, z : devant)
function relBasis(){let f=[cam.F[0],0,cam.F[2]];if(Math.hypot(f[0],f[2])<0.2)f=[0,0,-1];f=v3.norm(f);return {f,r:v3.norm(v3.cross(f,[0,1,0]))};}
function relPt(x,y,z){const b=relBasis();return [cam.P[0]+b.r[0]*x+b.f[0]*z,cam.P[1]+y,cam.P[2]+b.r[2]*x+b.f[2]*z];}
function relDir(x,y,z){const b=relBasis();return v3.norm([b.r[0]*x+b.f[0]*z,y,b.r[2]*x+b.f[2]*z]);}
// Volume de suspension. Le recyclage se fait à l'extérieur de la portée visible.
const NS=6800,snowP=f32(NS*3),snowBuf=f32(NS*8),snowGL=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,snowGL);gl.bufferData(gl.ARRAY_BUFFER,snowBuf,gl.DYNAMIC_DRAW);
function seedSnow(){
 for(let i=0;i<NS;i++){
  const j=i*8,k=i*3,near=i%3===0,m=near?5:11,bubble=i%53===1;
  for(let n=0;n<3;n++)snowP[k+n]=cam.P[n]+rnd(-m,m);
  snowBuf[j+3]=rnd(.72,1.1);snowBuf[j+4]=.94;snowBuf[j+5]=1;snowBuf[j+6]=rnd(.28,.99);
  snowBuf[j+7]=bubble?-rnd(.012,.024):(.0032+.013*pow(Math.random(),3))*(near?.72:1.26);
 }
}
function snowUpdate(dt){
 const p=cam.P,b=snowBuf,rate=v3.len(velocity);
 for(let i=0;i<NS;i++){
  let j=i*8,k=i*3,m=i%3===0?5:11,bub=b[j+7]<0,x=snowP[k]-p[0],y=snowP[k+1]-p[1],z=snowP[k+2]-p[2];
  let d=x*x+y*y+z*z,t=time*.57+i*2.39,eddy=(rate*.21+abs(turn)*.23)/(.45+d),drift=.024*sin(t+z*.48);
  x+=dt*(.032+drift+eddy*(x-y));y+=dt*((bub?.24+.08*sin(i):-.019-b[j+7]*3)+drift*.51+eddy*(y+x));
  let curl=turn*.17/(1+d);
  x+=dt*z*curl;z+=dt*(.018*cos(t*.65+x*.61)+eddy*z-curl*x);
  if(abs(x)>m)x-=Math.sign(x)*2*m;if(abs(y)>m)y-=Math.sign(y)*2*m;if(abs(z)>m)z-=Math.sign(z)*2*m;
  b[j]=snowP[k]=p[0]+x;b[j+1]=snowP[k+1]=p[1]+y;b[j+2]=snowP[k+2]=p[2]+z;
  b[j+4]=.91+.1*drift;
  b[j+6]=(.89+.27*sin(i*31.83)+.1*sin(t*2.3))*(i%3===0?1-sstep(12,24,d):1);
 }
}
const GMAX=5900, gbuf=f32(GMAX*8), glows=[], glowHooks=[];let nGlow=0, sparkAcc=0;
const glowGL=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,glowGL);gl.bufferData(gl.ARRAY_BUFFER,gbuf,gl.DYNAMIC_DRAW);
const SPARKC=[[0.25,0.6,1],[0.2,0.8,0.95],[0.35,0.55,1],[0.3,0.9,0.8]];
function glow(o){if(glows.length<GMAX-160){o.t=0;glows.push(o);}}
function spark(p,n,spread,col){
  for(let i=0;i<n;i++){const c=col||SPARKC[(Math.random()*SPARKC.length)|0];
    glow({x:p[0]+rnd(-spread,spread),y:p[1]+rnd(-spread,spread),z:p[2]+rnd(-spread,spread),vx:rnd(-.12,.12),vy:rnd(-.12,.12),vz:rnd(-.12,.12),
      life:rnd(0.5,2.4),s:rnd(0.008,0.02),r:c[0],g:c[1],b:c[2],k:0,a:rnd(0.5,1)});}
}
function pushGlow(x,y,z,r,g,b,e,s){if(nGlow>=GMAX)return;const k=nGlow*8,q=gbuf;q[k]=x;q[k+1]=y;q[k+2]=z;q[k+3]=r;q[k+4]=g;q[k+5]=b;q[k+6]=e;q[k+7]=s;nGlow++;}
function glowsUpdate(dt){
  // étincelles spontanées : plus fréquentes quand le ROV se déplace (stimulation mécanique)
  sparkAcc+=dt*(dir.sparkRate+Math.abs(dir.vy)*0.3);
  while(sparkAcc>1){sparkAcc-=1;const d=rnd(2,15),w=d*cam.tanH*1.1,sx=rnd(-1,1)*w*cam.aspect,sy=rnd(-1,1)*w;
    spark([cam.P[0]+cam.F[0]*d+cam.R[0]*sx+cam.U[0]*sy,cam.P[1]+cam.F[1]*d+cam.R[1]*sx+cam.U[1]*sy,cam.P[2]+cam.F[2]*d+cam.R[2]*sx+cam.U[2]*sy],Math.random()<0.25?rnd(3,7)|0:1,0.12);}
  const dmp=Math.exp(-1.5*dt);nGlow=0;
  for(let i=glows.length-1;i>=0;i--){
    const o=glows[i];o.t+=dt;
    if(o.t>=o.life){glows[i]=glows[glows.length-1];glows.pop();continue;}
    o.vx*=dmp;o.vy*=dmp;o.vz*=dmp;flow(o.x,o.y,o.z,time,FL);
    o.x+=(o.vx+FL[0])*dt;o.y+=(o.vy+FL[1])*dt;o.z+=(o.vz+FL[2])*dt;
  }
  for(const o of glows){
    const u=o.t/o.life;let e;
    if(o.k===0)e=Math.min(1,o.t/0.05)*(1-u)*(1-u);
    else if(o.k===1){const s=Math.sin(o.ph+o.t*o.tw);e=Math.min(1,o.t/0.5)*Math.pow(1-u,0.7)*(0.3+0.7*s*s);}
    else{const s=Math.sin(PI*u);e=s*s;}
    pushGlow(o.x,o.y,o.z,o.r,o.g,o.b,e*o.a,o.s);
  }
  for(const h of glowHooks)h(dt);
  sillageUpdate(dt);
}
// Sillage lumineux : le plancton (dinoflagellés) s'allume quand l'eau est remuée — devant et sur les flancs du bathyscaphe,
// dans le remous des animaux qui nagent, et autour du doigt. k : intensité voulue (FAUNE.sillage) ; null : réglage automatique
// (fort dans le noir habité, faible ailleurs dans les sites sombres, absent des songes et des fiches).
const SILLAGE={k:null,v:0,acc:0,accA:0,last:new Map()};
const SILC=[[0.3,0.72,1],[0.22,0.85,0.95],[0.42,0.8,1],[0.3,0.95,0.85]];
function sillageUpdate(dt){
 const S=SILLAGE,auto=single||site.dream?0:site.i===3?1:lampEff<0.35?0.5:site.depth>800?0.16:0.06;
 S.v=ease(S.v,S.k===null?auto:S.k,2,dt);const k=S.v;if(k<0.01||dt<=0)return;
 const vis=1-0.6*Math.min(1,lampEff);           // sous les phares, les éclairs se voient moins
 // 1. le bathyscaphe : l'eau poussée par la coque, devant et sur les flancs
 const sp=v3.len(velocity)+abs(turn)*1.5+(rail?0.12:0);
 S.acc+=dt*k*(16+120*Math.min(1.5,sp));
 while(S.acc>1){S.acc-=1;const d=0.7+3.8*Math.pow(Math.random(),1.6),w=d*cam.tanH*1.25,sx=rnd(-1,1)*w*cam.aspect,sy=rnd(-1,1)*w,side=Math.abs(sx)>w*cam.aspect*0.55?1:0.6;
  const c=SILC[(Math.random()*4)|0],p=[cam.P[0]+cam.F[0]*d+cam.R[0]*sx+cam.U[0]*sy,cam.P[1]+cam.F[1]*d+cam.R[1]*sx+cam.U[1]*sy,cam.P[2]+cam.F[2]*d+cam.R[2]*sx+cam.U[2]*sy];
  glow({x:p[0],y:p[1],z:p[2],vx:-velocity[0]*0.15+rnd(-.05,.05),vy:rnd(-.05,.05),vz:-velocity[2]*0.15+rnd(-.05,.05),life:rnd(0.6,2.2),s:rnd(0.008,0.022),r:c[0],g:c[1],b:c[2],k:0,a:rnd(0.45,1.2)*side*vis*Math.min(1,k*1.2)});}
 // 2. les animaux : chaque nageur laisse derrière lui une traînée d'éclairs, proportionnelle à son allure
 S.accA+=dt;if(S.accA>=0.05){const step=S.accA;S.accA=0;
  for(const a of cast){if(!a.draw||a.decor)continue;const L=S.last.get(a),P=a.pos;S.last.set(a,P.slice());if(!L)continue;
   const v=Math.hypot(P[0]-L[0],P[1]-L[1],P[2]-L[2])/step+(a.speed||0)*0.6+(a.flashT>0||a.flash>0.5?0.4:0);
   let n=k*(3+26*Math.min(1,v))*step*(a.pickR>1.5?2:1);const R=Math.min(1.2,0.25+a.pickR*0.45);
   while(n>0){if(n<1&&Math.random()>n)break;n-=1;const c=SILC[(Math.random()*4)|0];
    glow({x:P[0]+rnd(-R,R),y:P[1]+rnd(-R,R)*0.7,z:P[2]+rnd(-R,R),vx:rnd(-.03,.03),vy:rnd(-.03,.03),vz:rnd(-.03,.03),life:rnd(0.5,1.8),s:rnd(0.008,0.018),r:c[0],g:c[1],b:c[2],k:0,a:rnd(0.3,0.9)*vis*Math.min(1,k*1.2)});}}
  if(S.last.size>60)S.last.clear();}
 // 3. le doigt : l'impulsion se propage de proche en proche, un anneau de plancton qui s'allume
 if(impulse&&time-impulse.t<1.4){const u=(time-impulse.t)/1.4,r=0.15+1.6*u,n=k*dt*140*(1-u);
  for(let i=0;i<n;i++){const a=rnd(0,TAU),b=rnd(-1,1),q=Math.sqrt(1-b*b),c=SILC[(Math.random()*4)|0];
   glow({x:impulse.p[0]+r*q*Math.cos(a),y:impulse.p[1]+r*b,z:impulse.p[2]+r*q*Math.sin(a),vx:0,vy:0,vz:0,life:rnd(0.5,1.4),s:rnd(0.007,0.016),r:c[0],g:c[1],b:c[2],k:0,a:rnd(0.4,1)*vis});}}
}
function touchWater(x,y,big){
  const pos=rayPoint(x,y,4.2);impulse={p:pos,t:time};
  spark(pos,big?22:9,big?.34:.22);
  if(site.dream){ping([261.63,293.66,329.63,392,440,523.25][Math.min(5,Math.floor(x/innerWidth*6))],.059);}
}
function answer(){ // une lueur lointaine répond à l'alarme (interprétation)
  const p=relPt(rnd(4,9),rnd(-4,-1),rnd(12,17));
  for(let i=0;i<7;i++)glow({x:p[0]+rnd(-2,2),y:p[1]+rnd(-1,1),z:p[2]+rnd(-2,2),vx:0,vy:0,vz:0,life:rnd(3.5,6.5),s:rnd(0.12,0.3),r:0.45,g:0.75,b:1,k:2,a:rnd(0.25,0.6)});
  ping(196,0.03);
}

let bookmark=null,recall=null;
let site=sites[0],shot=0,elapsed=0,holdSite=false,auto=true,single=false,cast=[],passage=0,transition=null,speed=1,snowAmount=.83,bloom=1.07,quality='auto',clock=0,energy=1,illumManual=false,mutedLamp=1,mode=0,hideTimer=0,doze=0;
const textures={},stamp=()=>site.i===9?7+shot:shot,shotLen=()=>site.dream?64:site.i===2?65:site.i===3?45:34;
