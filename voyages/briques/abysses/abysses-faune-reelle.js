// Abysses — faune réelle : Animal (classe de base), pulse, Atolla (modèle dédié, trois espèces), Beroe abyssicola (modèle dédié, variante rouge),
// générateur paramétrique de méduses Gel et sa réserve (gelPool, getGel) ; faune du lot P1 : Praya (siphonophore), Poisson (cinq espèces),
// Vampyro (calmar vampire), Tomopteris, Enypniastes, Amphipodes ; aides cap, frame3, pieces, litBy.
// Les deux Atolla et les deux Béroé sont créées au chargement (pool, animals), dans cet ordre : il fixe l'ordre des tirages de Math.random.
// Dépend de : abysses-maillages.js, abysses-etat.js. Les profils de Gel viennent de JSPEC (abysses-especes.js, lu à l'exécution).
'use strict';

class Animal{
  constructor(){this.pos=[0,0,0];this.ax=[0,1,0];this.bx=[1,0,0];this.by=[0,0,1];this.alive=false;this.path=[];this.wander=false;this.leaving=false;
    this.bio=f32(16);this.bioC=f32(12);this.meshes=[];this.speed=0;this.reach=0.8;this.t=rnd(0,100);}
  // ax : axe de nage ; bx, by complètent un repère direct (bx × by = ax)
  orient(d){this.ax=v3.norm(d);const up=Math.abs(this.ax[1])>0.9?[1,0,0]:[0,1,0];this.bx=v3.norm(v3.cross(up,this.ax));this.by=v3.cross(this.ax,this.bx);}
  fixBasis(){const a=this.ax,b=this.bx,d=v3.dot(a,b),x=b[0]-a[0]*d,y=b[1]-a[1]*d,z=b[2]-a[2]*d,l=Math.hypot(x,y,z);
    if(l<1e-4){this.orient(a);return;}this.bx=[x/l,y/l,z/l];this.by=v3.cross(a,this.bx);}
  roll(a){const c=Math.cos(a),s=Math.sin(a),b=this.bx,y=this.by;this.bx=[b[0]*c+y[0]*s,b[1]*c+y[1]*s,b[2]*c+y[2]*s];this.by=v3.cross(this.ax,this.bx);}
  // tourne l'axe de nage vers le prochain point de passage, d'au plus « rate » radians
  steer(rate){
    let g=this.path[0];
    if(!g){if(!this.wander)return;g=[this.pos[0]+rnd(-4,4),this.pos[1]+rnd(-1.5,1.5),this.pos[2]+rnd(-4,4)];this.path.push(g);}
    const d=v3.sub(g,this.pos),dl=v3.len(d);
    if(dl<this.reach){this.path.shift();return;}
    const a=this.ax,dn=[d[0]/dl,d[1]/dl,d[2]/dl],ang=Math.acos(clamp(v3.dot(a,dn),-1,1));if(ang<1e-3)return;
    const t=Math.min(1,rate/ang);
    this.ax=v3.norm([a[0]+(dn[0]-a[0])*t+this.bx[0]*1e-4,a[1]+(dn[1]-a[1])*t+this.bx[1]*1e-4,a[2]+(dn[2]-a[2])*t+this.bx[2]*1e-4]);this.fixBasis();
  }
  leave(p){this.path=[p];this.wander=false;this.leaving=true;}
  setBio(i,x,y,z,k,r,g,b){const B=this.bio,C=this.bioC;B[i*4]=x;B[i*4+1]=y;B[i*4+2]=z;B[i*4+3]=k;C[i*3]=r;C[i*3+1]=g;C[i*3+2]=b;}
  // place un maillage rigide (coordonnées locales x→bx, y→by, z→ax)
  place(m,L,sr,sh){const d=m.dyn,P=this.pos,a=this.ax,b=this.bx,c=this.by;
    for(let i=0,k=0;i<m.n;i++,k+=3){const x=L[k]*sr,y=L[k+1]*sr,z=L[k+2]*sh,o=i*7;
      d[o]=P[0]+b[0]*x+c[0]*y+a[0]*z;d[o+1]=P[1]+b[1]*x+c[1]*y+a[1]*z;d[o+2]=P[2]+b[2]*x+c[2]*y+a[2]*z;}}
  stim(){return false;}
}
// ── Atolla wyvillei ─────────────────────────────────────────────
// Contraction de l'ombrelle sur un cycle : fermeture vive, tenue brève, réouverture lente, léger dépassement
function pulse(p){
  if(p<=0||p>=1)return 0;
  if(p<0.2){const x=p/0.2;return x*x*(3-2*x);}
  if(p<0.28)return 1;
  if(p<0.7){const x=(p-0.28)/0.42;return 1-x*x*(3-2*x);}
  return -0.06*Math.sin(PI*(p-0.7)/0.3);
}
// Une seule machine pour les trois Atolla de l'atlas : les réglages par espèce sont dans ATOLLAS (abysses-especes.js).
// Sans réglage, c'est Atolla wyvillei telle qu'elle a toujours été (les deux exemplaires créés au chargement).
const ATOLLA0={latin:'Atolla wyvillei',R:.8,dome:.3,long:1,fronts:[2,3],tint:[1,1,1],seg:1,mucus:0,tempo:1,wave:1};
class Atolla extends Animal{
  constructor(v){
    super();const V=this.v=v||ATOLLA0;this.kind='atolla';this.name=V.latin;const sz=V.R/0.8;
    this.pickR=1.0*sz;this.viewD=3.3*sz;this.minD=1.45*sz;this.maxD=11;this.reach=0.9*sz;this.active=true;
    const R=this.R=V.R,NU=this.NU=176,NI=this.NI=88,NV=this.NV=29,NT=this.NT=22,tn=V.tint;
    // Profil radial par rangée. 0–11 : disque central rigide ; 12–14 : sillon coronal (charnière) ; 15–21 : pédalies ; 22–28 : lappets.
    // Au-delà du disque, chaque rangée est un segment de longueur fixe : la contraction ajoute un angle, la marge s'enroule sans s'étirer.
    this.vv=f32(NV);this.ds=f32(NV);this.a0=f32(NV);this.fw=f32(NV);this.lag=f32(NV);this.th=f32(NV);this.bul=f32(NV);this.rowE=f32(NV);
    this.rr=f32(NV);this.hh=f32(NV);this.ang=f32(NV);this.cr=f32(NV);
    for(let j=0;j<NV;j++){
      if(j<=11)this.vv[j]=0.5*j/11;
      else{
        const q=(j-12)/16;this.fw[j]=0.2+1.15*q;this.lag[j]=0.11*q;
        if(j<=14){const k=j-12;this.vv[j]=0.52+0.02*k;this.ds[j]=0.03*R;this.a0[j]=[1.3,0.25,-0.85][k];this.th[j]=[0.012,0.02,0.03][k]*R;this.rowE[j]=0.2+0.25*k;}
        else if(j<=21){const k=(j-15)/6;this.vv[j]=0.595+0.205*k;this.ds[j]=0.26*R/7;this.a0[j]=-0.12+0.42*k;this.th[j]=(0.04-0.014*k)*R;
          this.bul[j]=0.05*R*Math.pow(Math.sin(PI*(0.08+0.84*k)),0.8);this.rowE[j]=1-0.15*k;}
        else{const k=(j-22)/6;this.vv[j]=0.8+0.2*(j-21)/7;this.ds[j]=0.21*R/7;this.a0[j]=0.34+0.38*k;this.th[j]=(0.02-0.014*k)*R;this.rowE[j]=0.7-0.5*k;}
      }
    }
    this.cT=f32(NU+1);this.sT=f32(NU+1);this.pb=f32(NU+1);this.wr=f32(NU+1);this.cTi=f32(NI+1);this.sTi=f32(NI+1);
    for(let i=0;i<=NU;i++){const a=i*TAU/NU;this.cT[i]=Math.cos(a);this.sT[i]=Math.sin(a);this.wr[i]=Math.cos(44*a);this.pb[i]=Math.pow(0.5+0.5*this.wr[i],2);}
    for(let i=0;i<=NI;i++){const a=i*TAU/NI;this.cTi[i]=Math.cos(a);this.sTi[i]=Math.sin(a);}
    // Exombrelle (dessus) et sous-ombrelle (dessous) : deux parois, l'épaisseur du gel est entre elles
    this.out=new Grid(NU+1,NV,true,true);this.inn=new Grid(NI+1,NV,true,false);
    for(let j=0;j<NV;j++){
      const v=this.vv[j];let c,o,ci,oi;
      if(j<=11){const s=j/11;c=[0.6-0.1*s,0.085-0.025*s,0.06-0.01*s];o=0.34-0.1*s;ci=[0.3,0.02,0.025];oi=s<0.8?0.82:0.55;}
      else if(j<=14){c=[0.33,0.03,0.035];o=0.42;ci=[0.4,0.04,0.04];oi=0.5;}
      else if(j<=21){const k=(j-15)/6;c=[0.72,0.15,0.1];o=0.2-0.06*k;ci=[0.62,0.1,0.06];oi=0.45-0.15*k;}
      else{const k=(j-22)/6;c=[0.78,0.24,0.16];o=0.12-0.07*k;ci=[0.68,0.16,0.11];oi=0.1-0.06*k;}
      if(V!==ATOLLA0){c=c.map((x,k)=>Math.min(1,x*tn[k]));ci=ci.map((x,k)=>Math.min(1,x*tn[k]));if(V.dome<.25){o=Math.min(.6,o*1.35);oi=Math.min(.9,oi*1.2);}}
      for(let i=0;i<=NU;i++)this.out.st(i,j,i/NU,v,c[0],c[1],c[2],o);
      for(let i=0;i<=NI;i++)this.inn.st(i,j,i/NI,v,ci[0],ci[1],ci[2],oi);
    }
    this.out.commit();this.inn.commit();
    this.out.mat={gel:[2.0,1.25,0.26,0.45],pat:[1,0.8,0.55,0],emis:[0.12,0.42,1.0],opaque:false,two:true};
    this.inn.mat={gel:[1.4,0.6,0.42,0.12],pat:[1,0.8,0.9,1],emis:[0.1,0.36,0.9],opaque:false,two:true};
    // Estomac pigmenté (masque la lueur des proies avalées) : sac à quatre lobes, ouvert vers le bas
    const sto=this.sto=new Grid(21,9,true,false);this.stoL=f32(sto.n*3);
    for(let j=0;j<9;j++)for(let i=0;i<21;i++){
      const a=i*TAU/20,ph=0.06+(j/8)*(PI*0.94-0.06),r=0.27*R*Math.pow(Math.sin(ph),0.75)*(1+0.2*Math.cos(4*a)),k=(j*21+i)*3;
      this.stoL[k]=r*Math.cos(a);this.stoL[k+1]=r*Math.sin(a);this.stoL[k+2]=-0.04*R-0.13*R*(1-Math.cos(ph));
      sto.st(i,j,i/20,j/8,Math.min(1,0.24*tn[0]),0.014*tn[1],0.022*tn[2],0.96);
    }
    sto.commit();sto.mat={gel:[2,0.5,0,0.15],pat:[0,0,0,0],emis:[0,0,0],opaque:true,two:false};
    // Huit gonades : un tore dont le petit rayon se renfle huit fois
    const gon=this.gon=new Grid(65,9,true,false);this.gonL=f32(gon.n*3);
    for(let j=0;j<9;j++)for(let i=0;i<65;i++){
      const a=i*TAU/64,ps=j*TAU/8,rt=0.004+0.058*R*Math.pow(0.5+0.5*Math.cos(8*a+0.4),0.8),r=0.4*R+rt*Math.cos(ps),k=(j*65+i)*3;
      this.gonL[k]=r*Math.cos(a);this.gonL[k+1]=r*Math.sin(a);this.gonL[k+2]=-0.075*R+0.62*rt*Math.sin(ps);
      gon.st(i,j,i/64,j/8,0.8,0.43,0.31,0.92);
    }
    gon.commit();gon.mat={gel:[2,0.5,0,0.2],pat:[0,0,0,0],emis:[0,0,0],opaque:true,two:false};
    // Tentacules : 21 courts, 1 hypertrophié (indice 0) qui traîne loin derrière
    this.tK=[];this.tOff=[];this.tSeg=[];
    let to=0;this.lg0=!!V.long;
    for(let k=0;k<NT;k++){const L0=k===0&&V.long,K=L0?36:12;this.tK.push(K);this.tOff.push(to);this.tSeg.push(L0?0.15:0.105*rnd(0.9,1.12)*V.seg*sz);to+=K;}
    this.tp=f32(to*3);this.tv=f32(to*3);
    this.tent=new Ribbons(this.tK);
    for(let k=0;k<NT;k++)for(let n=0;n<this.tK[k];n++){const s=n/(this.tK[k]-1);this.tent.st(k,n,s,0.72+0.1*s,0.2+0.26*s,0.14+0.22*s,0.4-0.25*s);}
    this.tent.commit();this.tent.mat={gel:[1.2,0.7,0.55,0.25],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
    this.stiff=[0,0.5,0.3,0.16,0.07];
    this.E=f32(NU+1);this.fronts=[];this.glowing=0;this.refr=0;this.charge=1;this.hurry=0;
    this.ph=2;this.cyc=1.2;this.T=2.2;this.cPrev=0;
    this.meshes=[this.sto,this.gon,this.inn,this.tent,this.out];
  }
  spawn(p,d){
    this.pos=p.slice();this.orient(d);this.alive=true;this.leaving=false;this.wander=false;this.path=[];this.active=true;
    this.speed=0.3;this.ph=rnd(0,0.5);this.T=2.2;this.cyc=1.2;this.cPrev=pulse(this.ph);this.fronts=[];this.refr=0;this.charge=1;this.hurry=0;this.glowing=1;
    const R=this.R,TP=this.tp,TV=this.tv;
    for(let k=0;k<this.NT;k++){const ct=this.cT[k*8],st=this.sT[k*8],lg=k===0;
      for(let n=0;n<this.tK[k];n++){const i=(this.tOff[k]+n)*3,s=this.tSeg[k]*n,ro=0.62*R+(lg&&this.lg0?0.08*s:0.8*s),up=lg&&this.lg0?-s:0.45*s;
        for(let c=0;c<3;c++)TP[i+c]=TV[i+c]=p[c]+(this.bx[c]*ct+this.by[c]*st)*ro+this.ax[c]*up;}}
    this.update(0.001);
  }
  // Alarme lumineuse : 2 ou 3 fronts d'onde bleus tournent autour de la couronne (~1 tour/s), plus lents et plus faibles si on insiste
  flash(){
    if(!this.alive||this.refr>0)return false;
    const V=this.v,dn=Math.random()<0.5?1:-1,n=Math.random()<0.5?V.fronts[0]:V.fronts[1],a=rnd(0,TAU),c=this.charge,sp=rnd(5.6,7.2)*(0.4+0.6*c)*V.wave;
    if(V.mucus)this.ooze=2.6*c;
    for(let k=0;k<n;k++)this.fronts.push({a:a+k*TAU/n+rnd(-0.3,0.3),w:dn*sp*rnd(0.93,1.07),dir:dn,t:0,dur:rnd(5.5,8)*(0.5+0.5*c),g:0.45+0.55*c});
    this.refr=4;this.charge*=0.7;this.hurry=4;ping(dn>0?277:247,0.035);return true;
  }
  stim(){return this.flash();}
  update(dt){
    this.t+=dt;const R=this.R,NV=this.NV,NU=this.NU,NI=this.NI,P=this.pos;
    this.refr=Math.max(0,this.refr-dt);this.charge=Math.min(1,this.charge+dt/70);
    // — Nage : la pulsation pousse, puis le corps glisse et ralentit jusqu'à la suivante —
    if(this.ph>=this.cyc){if(this.active){this.ph=0;this.T=(this.hurry>0?(this.hurry--,rnd(1.4,1.7)):rnd(1.9,2.7))/this.v.tempo;this.cyc=1.12+(Math.random()<0.18&&!this.hurry?rnd(0.5,1.3):rnd(0,0.35));}}
    else this.ph+=dt/this.T;
    const c=pulse(this.ph),dC=c-this.cPrev;this.cPrev=c;
    this.speed+=dC>0?0.95*dC:0.2*dC;this.speed*=Math.exp(-1.1*dt);if(this.speed<0)this.speed=0;
    this.steer((0.12+0.75*Math.max(c,0))*dt);this.roll(0.035*dt);
    flow(P[0],P[1],P[2],time,FL);
    if(!this.track)for(let k=0;k<3;k++)P[k]+=(this.ax[k]*this.speed+FL[k]*0.6)*dt;
    if(!this.active)P[1]-=0.03*dt;
    const ax=this.ax,bx=this.bx,by=this.by;
    // — Profil : disque rigide, puis chaîne de segments articulée au sillon ; la marge se ferme avec retard —
    const rr=this.rr,hh=this.hh,ang=this.ang,cr=this.cr,Rc=0.52*R,Hc=0.3*R;
    const Hd=this.v.dome*R;
    for(let j=0;j<=11;j++){const q=j/11*PI/2;rr[j]=Math.max(0.004,Rc*Math.sin(q));hh[j]=Hd*Math.pow(Math.max(0,Math.cos(q)),0.8);}
    for(let j=12;j<NV;j++){const cj=pulse(this.ph-this.lag[j]);cr[j]=cj;const a=this.a0[j]+cj*this.fw[j];ang[j]=a;
      rr[j]=rr[j-1]+this.ds[j]*Math.cos(a);hh[j]=hh[j-1]-this.ds[j]*Math.sin(a);}
    // — Alarme : intensité par méridien —
    const E=this.E;for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    if(this.fronts.length){
      E.fill(0);let tot=0,nb=0;
      for(const f of this.fronts){f.t+=dt;f.a+=f.w*dt;}
      this.fronts=this.fronts.filter(f=>f.t<f.dur);
      for(const f of this.fronts){
        const env=Math.min(1,f.t/0.12)*clamp((f.dur-f.t)/1.4,0,1)*f.g*(0.82+0.18*Math.sin(f.t*31+f.a));tot+=env;
        for(let i=0;i<=NU;i++){let dl=((f.a-i*TAU/NU)*f.dir)%TAU;if(dl<0)dl+=TAU;E[i]+=env*(dl<5.9?Math.exp(-dl*1.25):(dl-5.9)/(TAU-5.9));}
        if(nb<3){const ca=Math.cos(f.a),sa=Math.sin(f.a),ro=0.8*R,h=hh[19],e=env*1.5;
          this.setBio(nb,P[0]+(bx[0]*ca+by[0]*sa)*ro+ax[0]*h,P[1]+(bx[1]*ca+by[1]*sa)*ro+ax[1]*h,P[2]+(bx[2]*ca+by[2]*sa)*ro+ax[2]*h,4,0.14*e,0.5*e,1.1*e);nb++;}
      }
      this.setBio(3,P[0]-ax[0]*0.12,P[1]-ax[1]*0.12,P[2]-ax[2]*0.12,1.6,0.05*tot,0.18*tot,0.4*tot);
      this.glowing=1;
      // Atolla parva : une partie de la lumière est sécrétée ; les particules se détachent de la marge et restent dans le sillage
      if(this.ooze>0){this.ooze-=dt;if(Math.random()<dt*26*Math.min(1,this.ooze)){const a=rnd(0,TAU),ro=0.85*R;
        glow({x:P[0]+(bx[0]*Math.cos(a)+by[0]*Math.sin(a))*ro+ax[0]*hh[20],y:P[1]+(bx[1]*Math.cos(a)+by[1]*Math.sin(a))*ro+ax[1]*hh[20],z:P[2]+(bx[2]*Math.cos(a)+by[2]*Math.sin(a))*ro+ax[2]*hh[20],
          vx:rnd(-.03,.03)-ax[0]*.06,vy:rnd(-.03,.03)-ax[1]*.06,vz:rnd(-.03,.03)-ax[2]*.06,life:rnd(5,11),s:rnd(.01,.022),r:.18,g:.55,b:1,k:1,a:rnd(.5,1),ph:rnd(0,TAU),tw:rnd(.8,2.2)});}}
    }else if(this.glowing){E.fill(0);this.glowing=0;}
    // — Exombrelle : bourrelets des pédalies, plis radiaires quand la marge se resserre —
    let d=this.out.dyn;const W=NU+1;
    for(let j=0;j<NV;j++){const r0=rr[j],h0=hh[j],bu=this.bul[j],pl=j>14?0.03*cr[j]:0,e0=this.rowE[j];
      for(let i=0;i<=NU;i++){
        const r=r0*(1+pl*this.wr[i]),h=h0+bu*this.pb[i],cx=r*this.cT[i],cy=r*this.sT[i],o=(j*W+i)*7;
        d[o]=P[0]+bx[0]*cx+by[0]*cy+ax[0]*h;d[o+1]=P[1]+bx[1]*cx+by[1]*cy+ax[1]*h;d[o+2]=P[2]+bx[2]*cx+by[2]*cy+ax[2]*h;d[o+6]=e0*E[i];
      }}
    this.out.normals();
    // — Sous-ombrelle : décalée de l'épaisseur du gel le long de la normale du profil —
    const di=this.inn.dyn,Wi=NI+1;
    for(let j=0;j<NV;j++){let r0,h0;
      if(j<=11){r0=rr[j];h0=-0.035*R+0.1*hh[j];}else{const t=this.th[j];r0=rr[j]-t*Math.sin(ang[j]);h0=hh[j]-t*Math.cos(ang[j]);}
      const pl=j>14?0.03*cr[j]:0,e0=0.5*this.rowE[j];
      for(let i=0;i<=NI;i++){
        const r=r0*(1+pl*this.wr[i*2]),cx=r*this.cTi[i],cy=r*this.sTi[i],o=(j*Wi+i)*7;
        di[o]=P[0]+bx[0]*cx+by[0]*cy+ax[0]*h0;di[o+1]=P[1]+bx[1]*cx+by[1]*cy+ax[1]*h0;di[o+2]=P[2]+bx[2]*cx+by[2]*cy+ax[2]*h0;di[o+6]=e0*E[i*2];
      }}
    this.inn.normals();
    this.place(this.sto,this.stoL,1-0.06*c,1+0.1*c);this.sto.normals();
    this.place(this.gon,this.gonL,1,1);this.gon.normals();
    // — Tentacules : chaînes suiveuses amorties, ancrées sur les pédalies ; chacune réagit avec son propre retard —
    // Tentacules : chaînes amorties ancrées sur les pédalies. Elles se courbent avec la marge,
    // puis se redressent dans le courant avec un léger retard propre à chacune.
    const TP=this.tp;
    for(let k=0;k<this.NT;k++){
      const K=this.tK[k],off=this.tOff[k],seg=this.tSeg[k],lg=k===0&&this.lg0,col=k*8,o=(17*W+col)*7;
      const el=0.35-0.75*Math.max(cr[17],0)-(lg?0.45:0),ce=Math.cos(el),se=Math.sin(el),ct=this.cT[col],st=this.sT[col];
      const dx=(bx[0]*ct+by[0]*st)*ce+ax[0]*se*0.6,dy=(bx[1]*ct+by[1]*st)*ce+ax[1]*se*0.6,dz=(bx[2]*ct+by[2]*st)*ce+ax[2]*se*0.6;
      chainStep(TP,off,K,seg,(lg?2.4:4.6),(lg?0.010:0.018),(lg?0.55:0.28),time*0.8+k*1.7,dx,dy,dz,d[o],d[o+1],d[o+2],dt);
      this.tent.fill(k,TP,off,cam.P,lg?0.022:0.017,lg?0.004:0.003,0);
    }
    for(const m of this.meshes)m.upload();
  }
}
pool.atolla=[new Atolla(),new Atolla()];animals.push(pool.atolla[0],pool.atolla[1]);
// ── Beroe abyssicola ────────────────────────────────────────────
// Sac musculeux aplati, sans tentacules. Il glisse bouche en avant, sans pulsation : seuls les peignes ciliés battent.
class Beroe extends Animal{
  constructor(){
    super();this.kind='beroe';this.name='Beroe abyssicola';this.pickR=0.6;this.viewD=1.9;this.minD=0.95;this.maxD=7;this.reach=0.6;
    const NU=this.NU=64,NV=this.NV=34,NI=this.NI=40,NJ=this.NJ=22;this.L=0.9;this.W=0.3;
    this.cT=f32(NU+1);this.sT=f32(NU+1);this.cTi=f32(NI+1);this.sTi=f32(NI+1);
    for(let i=0;i<=NU;i++){const a=i*TAU/NU;this.cT[i]=Math.cos(a);this.sT[i]=Math.sin(a);}
    for(let i=0;i<=NI;i++){const a=i*TAU/NI;this.cTi[i]=Math.cos(a);this.sTi[i]=Math.sin(a);}
    // Paroi externe : gel presque clair, teinté de rose ; les lèvres sont un peu plus épaisses
    this.out=new Grid(NU+1,NV,true,false);
    for(let j=0;j<NV;j++){const v=j/(NV-1),lip=sstep(0.8,1,v);for(let i=0;i<=NU;i++)this.out.st(i,j,i/NU,v,0.86,0.6,0.66,0.13+0.15*lip);}
    this.out.commit();this.out.mat={gel:[2.4,1.25,0.11,0.8],pat:[4,0,1,0],emis:[0.1,0.85,0.8],opaque:false,two:true};
    // Pharynx pigmenté de rouge-pourpre, visible à travers la paroi
    this.inn=new Grid(NI+1,NJ,true,false);
    for(let j=0;j<NJ;j++){const v=j/(NJ-1);for(let i=0;i<=NI;i++)this.inn.st(i,j,i/NI,v,0.58-0.16*v,0.05,0.13,0.5);}
    this.inn.commit();this.inn.mat={gel:[1.6,0.7,0.5,0.15],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
    // Huit rangées de peignes posées sur la paroi
    this.comb=new Ribbons([38,38,38,38,38,38,38,38]);
    for(let k=0;k<8;k++)for(let n=0;n<38;n++)this.comb.st(k,n,n/37,0.9,0.93,1,0.66);
    this.comb.commit();this.comb.mat={gel:[1,0,1,0.3],pat:[2,54,1.8,0],emis:[0,0,0],opaque:false,two:false};
    this.RW=f32(6);this.pulses=[];this.adapt=0;this.charge=1;this.refr=0;this.combPh=rnd(0,50);this.burst=0;this.gape=0;this.gapeGoal=0;
    this.meshes=[this.inn,this.comb,this.out];
  }
  spawn(p,d){
    this.pos=p.slice();this.orient(d);this.alive=true;this.leaving=false;this.wander=false;this.path=[];
    this.speed=0.34;this.pulses=[];this.adapt=lampEff<0.25?1:0;this.charge=1;this.refr=0;this.burst=0;this.update(0.001);
  }
  // Section de la paroi à la cote v (0 : pôle aboral, à l'arrière ; 1 : lèvres, à l'avant). s : échelle radiale.
  row(v,s){
    const t=this.t,o=this.RW,lip=sstep(0.8,1,v);
    o[0]=Math.max(0.003,this.W*Math.pow(v,0.55)*(1-0.3*v*v*v*v)*(1+0.025*Math.sin(7*v-1.6*t))*s);   // rayon, avec un lent péristaltisme
    o[1]=1+0.12*lip;o[2]=0.66+(0.1+0.5*this.gape-0.66)*lip;                                        // aplatissement ; lèvres pincées
    o[3]=0.035*Math.sin(2.4*v-0.7*t)*v;o[4]=0.02*Math.sin(1.9*v-0.5*t+1)*v;o[5]=(v-0.5)*this.L;     // flexion du corps, cote axiale
  }
  // Effleuré, il répond par des impulsions bleu-vert le long de ses canaux — si sa photoprotéine n'a pas été inactivée par la lumière
  stim(){
    if(!this.alive||this.refr>0)return false;
    this.refr=2.4;this.burst=1;
    const A=this.adapt*this.charge,n=A<0.15?1:3+(Math.random()*2|0),v0=rnd(0.15,0.85);
    for(let k=0;k<n;k++){const g=f32(8);for(let i=0;i<8;i++)g[i]=rnd(0.3,1);
      this.pulses.push({v0:clamp(v0+rnd(-0.15,0.15),0.05,0.95),t:-k*rnd(0.3,0.55),sp:rnd(0.7,1.1),amp:Math.max(0.06,A)*(1-0.15*k),g});}
    if(A>=0.15){this.charge*=0.75;ping(330,0.03);}
    return A>=0.15;
  }
  update(dt){
    this.t+=dt;const P=this.pos,RW=this.RW;
    this.refr=Math.max(0,this.refr-dt);this.charge=Math.min(1,this.charge+dt/50);
    const dark=lampEff<0.25;this.adapt=ease(this.adapt,dark?1:0,dark?0.22:1.6,dt);   // adaptation à l'obscurité (très raccourcie)
    this.burst=ease(this.burst,0,0.5,dt);
    this.speed=ease(this.speed,0.34+0.75*this.burst+0.04*Math.sin(this.t*0.4),1.2,dt);
    this.steer(0.3*dt);this.roll(0.14*dt);
    flow(P[0],P[1],P[2],time,FL);if(!this.track)for(let k=0;k<3;k++)P[k]+=(this.ax[k]*this.speed+FL[k]*0.6)*dt;
    this.combPh+=dt*(1.6+4*this.speed);this.comb.mat.pat[3]=this.combPh%512;        // l'onde des peignes s'accélère avec la nage
    if(Math.random()<dt*0.06)this.gapeGoal=this.gapeGoal>0?0:rnd(0.2,0.5);
    this.gape=ease(this.gape,this.gapeGoal,0.8,dt);
    const a=this.ax,b=this.bx,c=this.by;
    const d=this.out.dyn,NU=this.NU,NV=this.NV,W=NU+1;
    for(let j=0;j<NV;j++){this.row(j/(NV-1),1);const r=RW[0],sx=RW[1],sy=RW[2],bo=RW[3],co=RW[4],z=RW[5];
      for(let i=0;i<=NU;i++){const x=r*this.cT[i]*sx+bo,y=r*this.sT[i]*sy+co,o=(j*W+i)*7;
        d[o]=P[0]+b[0]*x+c[0]*y+a[0]*z;d[o+1]=P[1]+b[1]*x+c[1]*y+a[1]*z;d[o+2]=P[2]+b[2]*x+c[2]*y+a[2]*z;d[o+6]=0;}}
    this.out.normals();
    const di=this.inn.dyn,NI=this.NI,NJ=this.NJ,Wi=NI+1;
    for(let j=0;j<NJ;j++){this.row(0.14+0.84*j/(NJ-1),0.78);const r=RW[0],sx=RW[1],sy=RW[2],bo=RW[3],co=RW[4],z=RW[5];
      for(let i=0;i<=NI;i++){const x=r*this.cTi[i]*sx+bo,y=r*this.sTi[i]*sy+co,o=(j*Wi+i)*7;
        di[o]=P[0]+b[0]*x+c[0]*y+a[0]*z;di[o+1]=P[1]+b[1]*x+c[1]*y+a[1]*z;di[o+2]=P[2]+b[2]*x+c[2]*y+a[2]*z;di[o+6]=0;}}
    this.inn.normals();
    // Rangées de peignes : bandes tangentes à la paroi, du pôle aboral jusqu'aux trois quarts du corps
    const cd=this.comb.dyn;
    for(let k=0;k<8;k++){
      const th=(k+0.5)*TAU/8,ct=Math.cos(th),st=Math.sin(th);
      for(let n=0;n<38;n++){
        this.row(0.05+0.77*n/37,1);const r=RW[0],sx=RW[1],sy=RW[2],z=RW[5];
        let nx=ct/sx,ny=st/sy,l=1/Math.hypot(nx,ny);nx*=l;ny*=l;
        let tx=-st*sx,ty=ct*sy;l=1/Math.hypot(tx,ty);tx*=l;ty*=l;
        const hw=0.021*Math.pow(Math.sin(PI*(0.04+0.92*n/37)),0.4),cx=r*ct*sx+RW[3]+nx*0.006,cy=r*st*sy+RW[4]+ny*0.006;
        const wx=b[0]*nx+c[0]*ny,wy=b[1]*nx+c[1]*ny,wz=b[2]*nx+c[2]*ny;
        let o=(k*38+n)*14;
        for(let sd=-1;sd<=1;sd+=2){const x=cx+tx*hw*sd,y=cy+ty*hw*sd;
          cd[o]=P[0]+b[0]*x+c[0]*y+a[0]*z;cd[o+1]=P[1]+b[1]*x+c[1]*y+a[1]*z;cd[o+2]=P[2]+b[2]*x+c[2]*y+a[2]*z;
          cd[o+3]=wx;cd[o+4]=wy;cd[o+5]=wz;cd[o+6]=0;o+=7;}
      }
    }
    // Bioluminescence : fronts qui partent du point touché et courent vers les deux pôles, chaque canal avec sa propre intensité
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    if(this.pulses.length){
      let nb=0;
      for(const p of this.pulses)p.t+=dt;
      this.pulses=this.pulses.filter(p=>p.t*p.sp<1.25);
      for(const p of this.pulses){
        if(p.t<0)continue;
        const v1=p.v0+p.sp*p.t,v2=p.v0-p.sp*p.t,env=p.amp*Math.min(1,p.t/0.06),glowAll=0.25*Math.exp(-p.t*2.5);
        for(let j=0;j<NV;j++){
          const v=j/(NV-1),e1=(v-v1)/0.085,e2=(v-v2)/0.085,sh=env*(Math.exp(-e1*e1)+Math.exp(-e2*e2)+glowAll);
          if(sh<0.004)continue;
          for(let i=0;i<=NU;i++)d[(j*W+i)*7+6]+=sh*p.g[(i*8/NU|0)&7];
        }
        for(let q=0;q<2;q++){const vf=q?v2:v1;
          if(nb<4&&vf>0&&vf<1){const z=(vf-0.5)*this.L,e=env*1.1;this.setBio(nb++,P[0]+a[0]*z,P[1]+a[1]*z,P[2]+a[2]*z,9,0.1*e,0.85*e,0.8*e);}}
      }
    }
    for(const m of this.meshes)m.upload();
  }
}
pool.beroe=[new Beroe(),new Beroe()];animals.push(pool.beroe[0],pool.beroe[1]);

// ── Générateur paramétrique de méduses (Gel) ──────────────────────
// Profil de cloche, canaux, bras, rythme et lumière par espèce (JSPEC, DREAMSPEC). Traits distinctifs optionnels (lot P1) :
// pig et crown (coronates : pigment presque opaque, sillon coronal, lappets), sto (estomac pigmenté), sig (signature lumineuse en points),
// ped (trompe), knob (bouton apical), milk (cloche laiteuse), salvo (salves), fire (canaux irisés), net (mailles), giant (échelle).
// Les points lumineux d'une signature passent par this.stars (dessinés avec les lueurs, comme ceux des formes de songe).
class Gel extends Animal{
  constructor(sp){
    super();this.sp=sp;this.kind='gel';this.name=sp.latin;this.fr=sp.fr;
    const NU=this.NU=(sp.lobes>=32?96:80),NV=this.NV=26;
    // échelle d'observation : les petites espèces sont agrandies pour rester lisibles au hublot
    this.W=Math.max(0.42,sp.size*0.5);this.H=this.W*sp.hf;this.pickR=Math.max(0.32,this.W*1.35);
    this.viewD=Math.max(2.8,this.W*4.2);this.minD=Math.max(1.2,this.W*2.1);this.maxD=Math.max(12,this.W*10);
    const cr=sp.crown,g=cr?cr.g:0.7;this.jg=Math.round(g*(NV-1));
    // cloche : surface ouverte à deux faces, opaque seulement dans la lumière rasante (sauf pigment des coronates, cloche laiteuse)
    this.bell=new Grid(NU+1,NV,true,true);
    for(let j=0;j<NV;j++){
      const v=j/(NV-1),lum=0.86+0.28*Math.sin(v*5.3+sp.lobes);
      let o=0.135+0.22*v*v;
      if(sp.milk)o+=sp.milk*(1-0.45*v);
      if(sp.pig)o=v<g+0.04?Math.max(o,sp.pig*(0.78+0.22*(1-v/g))):o+sp.pig*0.32;
      const dk=sp.pig&&v<g?0.82+0.3*v:1;
      for(let i=0;i<=NU;i++)this.bell.st(i,j,i/NU,v,clamp(sp.color[0]*lum*dk,0,1),clamp(sp.color[1]*lum*dk,0,1),clamp(sp.color[2]*lum*dk,0,1),Math.min(0.94,o));
    }
    this.bell.commit();
    this.bell.mat={gel:[sp.shape==='bag'?3.0:2.0,sp.pig?0.7:1.15,0.14,sp.pig?0.75:0.55],pat:[sp.pat,sp.patA,sp.mode==='rim'?0.82:0.55,0],emis:[sp.glow[0]*1.15,sp.glow[1]*1.15,sp.glow[2]*1.15],opaque:false,two:true};
    // bras oraux : quatre rubans traînants
    this.AP=f32(4*17*3);this.armTip=f32(4*17);this.arm=new Ribbons([17,17,17,17]);
    for(let k=0;k<4;k++)for(let n=0;n<17;n++){
      const s=n/16;this.arm.st(k,n,s,sp.color[0]*1.05,sp.color[1]*1.02,sp.color[2]*1.02,sp.id==='stygiomedusa'?0.8-0.3*s:0.42-0.25*s);
    }
    this.arm.commit();this.arm.mat={gel:[2.0,0.9,0.16,0.25],pat:[11,sp.id==='deepstaria'?26:18,0,0],emis:[sp.glow[0],sp.glow[1],sp.glow[2]],opaque:false,two:false};
    // tentacules marginaux
    this.NT=sp.tent|0;this.KT=this.NT?40:0;this.TP=f32(Math.max(1,this.NT*40)*3);this.tipE=f32(40);
    this.tent=null;
    if(this.NT){
      this.tent=new Ribbons(new Array(this.NT).fill(40));
      for(let k=0;k<this.NT;k++)for(let n=0;n<40;n++)this.tent.st(k,n,n/39,sp.color[0]*1.1,sp.color[1]*1.08,sp.color[2]*1.08,(sp.pig?0.7:0.58)-0.32*n/39);
      this.tent.commit();this.tent.mat={gel:[1.4,0.55,0.2,0.15],pat:[0,0,0,0],emis:[sp.glow[0],sp.glow[1],sp.glow[2]],opaque:false,two:false};
      if(sp.mode==='tentacles'&&!sp.fiction)this.tPh=Array.from({length:this.NT},()=>rnd(0,1));
    }
    this.meshes=[this.arm,this.bell];if(this.tent)this.meshes.push(this.tent);
    // estomac pigmenté des coronates (masque la lueur des proies), vu au travers de la cloche
    if(sp.sto){
      const st=sp.sto,sto=this.sto=new Grid(21,9,true,false);this.stoL=f32(sto.n*3);
      for(let j=0;j<9;j++)for(let i=0;i<21;i++){
        const a=i*TAU/20,ph=0.06+(j/8)*(PI*0.94-0.06),r=st.r*this.W*Math.pow(Math.sin(ph),0.75)*(1+0.18*Math.cos(4*a)),k=(j*21+i)*3;
        this.stoL[k]=r*Math.cos(a);this.stoL[k+1]=r*Math.sin(a);this.stoL[k+2]=this.H*(0.84-st.h*(1-Math.cos(ph))*0.5);
        sto.st(i,j,i/20,j/8,st.col[0],st.col[1],st.col[2],0.95);
      }
      sto.commit();sto.mat={gel:[2,0.5,0,0.2],pat:[0,0,0,0],emis:[0,0,0],opaque:true,two:false};
      this.meshes.unshift(sto);
    }
    // trompe (Geryonia) ou pédoncule (Benthocodon) : un tube souple qui pend sous la cloche
    if(sp.ped){
      const pd=sp.ped,ped=this.ped=new Grid(9,16,true,false);this.PP=f32(16*3);
      for(let j=0;j<16;j++)for(let i=0;i<9;i++){const u=j/15;ped.st(i,j,i/8,u,pd.col[0]*(0.9+0.2*u),pd.col[1],pd.col[2],(pd.a||0.5)+0.35*u);}
      ped.commit();ped.mat={gel:[1.8,0.9,0.3,0.4],pat:[0,0,0,0],emis:[sp.glow[0],sp.glow[1],sp.glow[2]],opaque:false,two:true};
      this.meshes.unshift(ped);
    }
    // Halitrephes : seize canaux radiaires jaunes et roses (lumière renvoyée seulement)
    if(sp.fire){
      const n=this.nFire=sp.fire.n;this.fire=new Ribbons(new Array(n).fill(NV-2));this.FP=f32(n*(NV-2)*3);
      for(let k=0;k<n;k++)for(let m=0;m<NV-2;m++){const u=m/(NV-3);
        this.fire.st(k,m,u,1,0.86-0.5*u,0.2+0.42*u*u,0.55+0.3*Math.sin(PI*u));}
      this.fire.commit();this.fire.mat={gel:[1.1,0.4,0.6,0.9],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
      this.meshes.push(this.fire);
    }
    // Deepstaria : un réseau de mailles, deux familles de spirales qui se croisent en losanges
    if(sp.net){
      const n=this.nNet=sp.net.n;this.net=new Ribbons(new Array(2*n).fill(20));this.NP=f32(2*n*20*3);
      for(let k=0;k<2*n;k++)for(let m=0;m<20;m++)this.net.st(k,m,m/19,0.82,0.92,1,0.32+0.22*Math.sin(PI*m/19));
      this.net.commit();this.net.mat={gel:[1.6,0.8,0.3,0.6],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
      this.meshes.push(this.net);this.close=0.3;this.snap=0;
    }
    // Stygiomedusa : un petit poisson compagnon donne l'échelle
    if(sp.giant&&typeof Poisson!=='undefined'){this.mate=new Poisson('thalasso');this.meshes.push(...this.mate.meshes);this.matePh=rnd(0,TAU);}
    // signature lumineuse : points fixés sur la cloche
    this.stars=[];this.sg={t:99,a:0,v:0.4};
    if(sp.sig==='dots'||sp.sig==='groove'||sp.sig==='spread')this.dots=Array.from({length:sp.sig==='spread'?34:sp.sig==='groove'?40:56},()=>({i:(Math.random()*NU)|0,j:2+((Math.random()*Math.max(1,this.jg-3))|0),ph:rnd(0,TAU),d:rnd(0,0.5)}));
    this.salvoN=0;this.rest=0;
    this.ph=rnd(0,0.6);this.cPrev=0;this.glow=0;this.flashT=0;this.refr=0;this.speed=0;
  }
  prof(v,o){
    const sp=this.sp,W=this.W,H=this.H,s=Math.sin(v*PI/2),c=Math.cos(v*PI/2);let r,h;
    if(sp.shape==='flat'){r=W*Math.pow(s,0.5);h=H*Math.pow(c,2.2);}
    else if(sp.shape==='helmet'){r=W*Math.pow(s,0.55);h=H*Math.pow(c,0.9)-H*0.10*Math.exp(-Math.pow((v-0.72)/0.08,2));}
    else if(sp.shape==='globe'){r=W*Math.pow(s,0.7);h=H*Math.pow(1-v,1.6);}
    else if(sp.shape==='bag'){
      if(this.close===undefined){r=W*(0.35+0.65*Math.pow(v,0.45));h=H*Math.pow(1-v,1.7);}
      else{const k=this.close,ro=W*1.2*Math.pow(v,0.62),ho=H*0.5*(1-Math.pow(v,1.4)),rc=W*(0.22+0.78*Math.pow(Math.sin(PI*Math.min(1,0.12+v*0.98)),0.8)),hc=H*(1-1.75*Math.pow(v,1.1));
        r=ro+(rc-ro)*k;h=ho+(hc-ho)*k;}
    }
    else if(sp.shape==='bigred'){r=W*Math.pow(s,0.65);h=H*Math.pow(c,1.0);}
    else if(sp.shape==='orb'){r=W*Math.sin(v*PI*0.5);h=H*Math.cos(v*PI*0.5);}
    else if(sp.shape==='sail'){r=W*(0.16+0.84*Math.pow(s,0.72));h=H*(1-v)*(0.7+0.3*Math.cos(v*PI));}
    else if(sp.shape==='star'){r=W*Math.pow(s,0.66);h=H*Math.pow(c,0.9);}
    else if(sp.shape==='cone'){r=W*(0.05+0.95*Math.pow(v,0.8))*(1-0.08*v*v);h=H*(1-Math.pow(v,1.18));}
    else if(sp.shape==='thimble'){if(v<0.3){const q=v/0.3*PI/2;r=W*Math.sin(q);h=H-W*0.85*(1-Math.cos(q));}else{r=W*(1-0.07*(v-0.3));h=(H-W*0.85)*(1-(v-0.3)/0.7);}}
    else{r=W*Math.pow(s,0.8);h=H*Math.pow(c,1.2);}
    if(sp.knob){const k=Math.exp(-Math.pow(v/0.1,2));h+=H*sp.knob*k;r*=1-0.35*sp.knob*Math.exp(-Math.pow((v-0.12)/0.06,2));}
    if(sp.crown){const d=Math.exp(-Math.pow((v-sp.crown.g)/0.035,2));r*=1-0.075*d;h-=0.035*H*d;}
    o[0]=r*(1+0.035*Math.sin(v*6.0+sp.lobes)*v);o[1]=h;o[2]=s;
  }
  // par angle : cos, sin, cos/sin de la phase des lobes, de 3 angles, de 2 phases ; par point : rangée après découpe des
  // lappets, profil, onde en vv, vv⁴ et vv³. Constant, sauf pour la nappe de Deepstaria qui s'ouvre et se referme.
  preparerCloche(){
    const sp=this.sp,NU=this.NU,NV=this.NV,cr=sp.crown,nl=cr?cr.n:0,g=cr?cr.g:0,dep=cr?cr.dep:0,PS=[0,0,0];
    const K=this.kt||(this.kt={a:new Float64Array((NU+1)*8),v:new Float64Array((NU+1)*NV*9),fait:false});
    if(!K.fait){K.fait=true;for(let i=0;i<=NU;i++){const th=i/NU*TAU,f=th*sp.lobes;K.a.set([Math.cos(th),Math.sin(th),Math.cos(f),Math.sin(f),Math.cos(3*th),Math.sin(3*th),Math.cos(f*2),Math.sin(f*2)],i*8);}}
    for(let j=0;j<NV;j++){
      const v=j/(NV-1);if(!cr)this.prof(v,PS);
      for(let i=0;i<=NU;i++){
        let vv=v;
        // lappets : entre deux lappets, la marge s'arrête plus haut (découpe en pétales)
        if(cr){if(v>g){const L=Math.sqrt(Math.abs(Math.cos(nl*(i/NU*TAU)*0.5)));vv=g+(v-g)*(1-dep*(1-L));}this.prof(vv,PS);}
        const q=(j*(NU+1)+i)*9,V=K.v;
        V[q]=vv;V[q+1]=PS[0];V[q+2]=PS[1];V[q+3]=Math.sin(vv*11);V[q+4]=Math.cos(vv*11);V[q+5]=vv*vv*vv*vv;V[q+6]=vv*vv*vv;
      }
    }
    return K;
  }
  spawn(p,d){
    this.pos=p.slice();this.orient(d);this.alive=true;this.leaving=false;this.wander=false;this.path=[];
    this.speed=0.15;this.ph=rnd(0,0.5);this.flashT=0;this.refr=0;this.glow=0;this.cPrev=0;this.sg.t=99;
    // bras oraux initialisés derrière la cloche : jamais de ruban tendu vers l'origine du monde
    for(let k=0;k<4;k++)for(let n=0;n<17;n++){
      const i=(k*17+n)*3,th=k/4*TAU+0.4,rr=this.W*0.22,seg=this.sp.armLen*this.W/16;
      this.AP[i]=p[0]+(this.bx[0]*Math.cos(th)+this.by[0]*Math.sin(th))*rr-this.ax[0]*(this.H*0.05+n*seg);
      this.AP[i+1]=p[1]+(this.bx[1]*Math.cos(th)+this.by[1]*Math.sin(th))*rr-this.ax[1]*(this.H*0.05+n*seg);
      this.AP[i+2]=p[2]+(this.bx[2]*Math.cos(th)+this.by[2]*Math.sin(th))*rr-this.ax[2]*(this.H*0.05+n*seg);
    }
    if(this.NT)for(let k=0;k<this.NT;k++){
      const a=k/this.NT*TAU,R=this.W;
      for(let n=0;n<40;n++){const i=(k*40+n)*3;
        this.TP[i]=p[0]+(this.bx[0]*Math.cos(a)+this.by[0]*Math.sin(a))*R*0.7-this.ax[0]*(n*this.sp.tentLen*this.W/39);
        this.TP[i+1]=p[1]+(this.bx[1]*Math.cos(a)+this.by[1]*Math.sin(a))*R*0.7-this.ax[1]*(n*this.sp.tentLen*this.W/39);
        this.TP[i+2]=p[2]+(this.bx[2]*Math.cos(a)+this.by[2]*Math.sin(a))*R*0.7-this.ax[2]*(n*this.sp.tentLen*this.W/39);}
    }
    if(this.ped){const sg=this.sp.ped.len*this.W/15;for(let n=0;n<16;n++)for(let c=0;c<3;c++)this.PP[n*3+c]=p[c]+this.ax[c]*(this.H*0.6-n*sg);}
    if(this.mate)this.mate.spawn(v3.add(p,v3.mul(this.ax,-this.H)),this.bx);
    this.update(0.001);
  }
  // Effleurement : la réponse varie avec l'espèce, et s'épuise
  stim(){
    if(!this.alive||this.refr>0)return false;
    const sp=this.sp;this.refr=5;this.flashT=3.4;ping(280,0.03);
    if(sp.sig){this.sg.t=0;this.sg.a=rnd(0,TAU);this.sg.v=rnd(0.25,0.55);}
    if(sp.net)this.snap=6;
    if(sp.mode==='mucus'){
      for(let i=0;i<22;i++){const a=rnd(0,TAU),r=this.W*rnd(0.4,1.2),h=this.H*rnd(-0.2,0.5),c=sp.glow;
        glow({x:this.pos[0]+(this.bx[0]*Math.cos(a)+this.by[0]*Math.sin(a))*r+this.ax[0]*h,
              y:this.pos[1]+(this.bx[1]*Math.cos(a)+this.by[1]*Math.sin(a))*r+this.ax[1]*h,
              z:this.pos[2]+(this.bx[2]*Math.cos(a)+this.by[2]*Math.sin(a))*r+this.ax[2]*h,
              vx:rnd(-.05,.05),vy:rnd(-.04,.04),vz:rnd(-.05,.05),life:rnd(9,22),s:rnd(0.012,0.03),r:c[0],g:c[1],b:c[2],k:1,a:rnd(0.4,0.9),ph:rnd(0,TAU),tw:rnd(0.6,2.4)});}
    }
    return true;
  }
  // position d'un point de la cloche (angle th, rangée fractionnaire v de 0 à 1), décalée le long de la normale
  bellAt(th,v,off,o){
    const NU=this.NU,NV=this.NV,d=this.bell.dyn;let fi=((th/TAU)%1+1)%1*NU,fj=clamp(v,0,1)*(NV-1);
    const i0=Math.min(NU-1,fi|0),j0=Math.min(NV-2,fj|0),a=fi-i0,b=fj-j0;
    for(let c=0;c<3;c++){
      const q=(j,i)=>{const k=(j*(NU+1)+i)*7;return d[k+c]+d[k+3+c]*off;};
      o[c]=(q(j0,i0)*(1-a)+q(j0,i0+1)*a)*(1-b)+(q(j0+1,i0)*(1-a)+q(j0+1,i0+1)*a)*b;
    }
    return o;
  }
  // éclairement d'un point par les deux phares (faisceau compris) : la lumière renvoyée ne vaut que si elle est reçue
  lit(p){let s=0;for(let l=0;l<2;l++){const dx=p[0]-lampPos[l*3],dy=p[1]-lampPos[l*3+1],dz=p[2]-lampPos[l*3+2],dl=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
    const c=(dx*lampAim[0]+dy*lampAim[1]+dz*lampAim[2])/dl;s+=(0.13+0.87*sstep(0.86,0.99,c))/(1+0.041*dl*dl);}return s*0.5*lampEff;}
  update(dt){
    this.t+=dt;const sp=this.sp,P=this.pos,t=this.t,NU=this.NU,NV=this.NV;
    this.refr=Math.max(0,this.refr-dt);this.flashT=Math.max(0,this.flashT-dt);this.sg.t+=dt;
    // — Pouls : contraction vive, réouverture lente, glisse entre deux battements (Aglantha : salves, puis elle se laisse couler) —
    if(sp.salvo&&this.rest>0){this.rest-=dt;if(!this.track)P[1]-=0.04*dt;}
    else{this.ph+=dt*sp.rate*(sp.salvo?1.5:1);if(this.ph>1.45){this.ph-=1.45;if(sp.salvo&&++this.salvoN>=4){this.salvoN=0;this.rest=rnd(1.6,3.2);this.ph=1.2;}}}
    const c=pulse(this.ph),dC=c-this.cPrev;this.cPrev=c;
    this.speed+=dC*sp.push;this.speed*=Math.exp(-sp.drag*dt);if(this.speed<0)this.speed=0;
    this.steer(sp.turn*dt);this.roll(0.012*Math.sin(this.t*0.27)*dt);
    flow(P[0],P[1],P[2],time,FL);if(!this.track)for(let k=0;k<3;k++)P[k]+=(this.ax[k]*this.speed+FL[k]*0.5)*dt;
    // Deepstaria : la nappe s'ouvre, puis se referme en sac (vite si on la touche)
    if(sp.net){this.snap=Math.max(0,this.snap-dt);const goal=this.snap>0?1:0.5-0.5*Math.cos(t*TAU/22);this.close=ease(this.close,goal,this.snap>0?0.9:0.35,dt);}
    const a=this.ax,b=this.bx,cc=this.by;
    // — Lumière : elle émane de zones précises selon l'espèce —
    const mode=sp.mode,sig=sp.sig;
    const emits=mode!=='none'&&mode!=='iridescent';
    let A=emits?(this.flashT>0?(0.45+0.55*Math.pow(0.5+0.5*Math.sin(this.flashT*8.0),2.0)):(sp.baseGlow+Math.max(c,0)*0.22)):0;
    if(sig)A=sp.baseGlow+Math.max(c,0)*0.05;
    this.glow=A;
    const d=this.bell.dyn,cr=sp.crown,g=cr?cr.g:0,dep=cr?cr.dep:0;
    // Ce qui ne dépend que du point de la cloche (angle, profil, ondulations en espace) est calculé une fois : la boucle
    // ne garde que le temps, par les formules d'addition — mêmes points, une dizaine de fonctions de moins par point.
    const K=this.close===undefined?(this.kc||(this.kc=this.preparerCloche())):this.preparerCloche();
    const k1=Math.cos(t*.5),k2=Math.sin(t*.5),k3=Math.cos(t*.72),k4=Math.sin(t*.72),k5=Math.cos(t*.54),k6=Math.sin(t*.54),
      k7=Math.cos(t*.77),k8=Math.sin(t*.77),k9=Math.cos(t*.8),k10=Math.sin(t*.8),p1=Math.cos(t*.08),p2=Math.sin(t*.08);
    const fleur=sp.shape==='star'||sp.shape==='flower'||sp.shape==='crown',W=this.W,V=K.v,A0=K.a;
    for(let j=0;j<NV;j++){
      const v=j/(NV-1);
      const e=(mode==='none'||mode==='iridescent'?0:(mode==='rim'?(v>0.72?1.7:0.05):(mode==='canals'?1.0:(mode==='tentacles'?0.05:(mode==='mucus'?0.16:mode==='sig'?0.12:0.35)))))*(0.18+0.82*A);
      for(let i=0;i<=NU;i++){
        const n=j*(NU+1)+i,o=n*7,q=n*9,m=i*8;
        const vv=V[q],ct=A0[m],st=A0[m+1];
        const flare=V[q+5]*0.06*W*c*(cr?2.2:1);
        const r=V[q+1]*(1-0.15*c)+0.012*W*(V[q+3]*k9+V[q+4]*k10),hh=V[q+2]*(1+0.10*c)+flare;
        const petals=fleur?1+0.13*V[q+6]*(A0[m+2]*p1-A0[m+3]*p2):1;
        const edge=V[q+5],sf=A0[m+3],cf=A0[m+2],s3=A0[m+5],c3=A0[m+4];
        const rr=r*petals*(1+0.039*edge*(sf*k1+cf*k2)+.011*vv*(s3*k3+c3*k4));
        const H2=hh+W*edge*(.037*(sf*k5+cf*k6)+.041*(s3*k7+c3*k8)+.013*(A0[m+7]*k9+A0[m+6]*k10));
        d[o]=P[0]+b[0]*rr*ct+cc[0]*rr*st+a[0]*H2;d[o+1]=P[1]+b[1]*rr*ct+cc[1]*rr*st+a[1]*H2;d[o+2]=P[2]+b[2]*rr*ct+cc[2]*rr*st+a[2]*H2;d[o+6]=e;
      }
    }
    this.bell.normals();
    this.stars.length=0;
    if(sig)this.signature(dt);
    const tip=0.02+1.1*A;
    for(let n=0;n<40;n++)this.tipE[n]=!emits?0:mode==='tentacles'?0.02+tip*(n/39)*(n/39):(mode==='rim'?0.02:0.05+0.15*A);
    let tipx=0,tipy=0,tipz=0;
    if(this.NT){
      const segT=Math.max(0.006,sp.tentLen*this.W/39),stf=sp.stiff?1:0;
      // tentacules qui s'allument par impulsions le long de leur longueur (espèces réelles seulement)
      const pulsing=mode==='tentacles'&&!sp.fiction;
      for(let k=0;k<this.NT;k++){
        const th=k/this.NT*TAU,rad=b[0]*Math.cos(th)+cc[0]*Math.sin(th),rady=b[1]*Math.cos(th)+cc[1]*Math.sin(th),radz=b[2]*Math.cos(th)+cc[2]*Math.sin(th);
        let bx=rad*(0.45+0.5*stf)-a[0]*(0.8-0.35*stf),by=rady*(0.45+0.5*stf)-a[1]*(0.8-0.35*stf)-0.30*(1-0.6*stf),bz=radz*(0.45+0.5*stf)-a[2]*(0.8-0.35*stf);
        // ancrage : au creux entre deux lappets pour les coronates, sinon sur la marge
        let io;
        if(cr){const ii=Math.round(((k+0.5)/this.NT)*NU)%NU,jj=Math.max(1,Math.round((g+(1-g)*(1-dep))*(NV-1))-1);io=(jj*(NU+1)+ii)*7;}
        else io=((NV-1)*(NU+1)+Math.round(k/this.NT*NU))*7;
        const ax=d[io],ay=d[io+1],az=d[io+2];
        if(sp.id==='solmissus'){bx+=a[0]*1.3;by+=a[1]*1.3;bz+=a[2]*1.3;}
        chainStep(this.TP,k*40,40,segT*(.85+.22*Math.sin(17*k)),2.1+2.4*stf,0.073+0.004*Math.sin(k*1.7)+0.1*stf,0.46*(1-0.5*stf),time*0.7+k*1.3,bx,by,bz,ax,ay,az,dt);
        const i=k*40*3+39*3;tipx+=this.TP[i]/this.NT;tipy+=this.TP[i+1]/this.NT;tipz+=this.TP[i+2]/this.NT;
        if(pulsing){const pk=(t*0.32+this.tPh[k])%1.6;for(let n=0;n<40;n++){const u=n/39,q=(u-pk)/0.07;this.tipE[n]=0.02+0.5*A*u*u+(1.2+0.8*A)*Math.exp(-q*q)*(pk<1.05?1:0);}}
        this.tent.fill(k,this.TP,k*40,cam.P,Math.max(.003,sp.tentW*.72),Math.max(.0014,sp.tentW*.22),0,this.tipE);
      }
    }
    // — Trompe : tube souple suspendu au centre de la sous-ombrelle —
    if(this.ped)this.trompe(dt,c);
    // — Bras oraux : larges rubans, plus lents que les tentacules —
    const segA=Math.max(0.012,sp.armLen*this.W/16);let atx=0,aty=0,atz=0;
    for(let k=0;k<4;k++){
      const th=k/4*TAU+0.4,rad=b[0]*Math.cos(th)+cc[0]*Math.sin(th),rady=b[1]*Math.cos(th)+cc[1]*Math.sin(th),radz=b[2]*Math.cos(th)+cc[2]*Math.sin(th);
      const ax=P[0]+rad*this.W*0.22-a[0]*this.H*0.05,ay=P[1]+rady*this.W*0.22-a[1]*this.H*0.05,az=P[2]+radz*this.W*0.22-a[2]*this.H*0.05;
      chainStep(this.AP,k*17,17,segA,1.9,0.069,0.16,time*0.55+k*2.1,rad*0.28-a[0]*0.9,rady*0.28-a[1]*0.9-0.22,radz*0.28-a[2]*0.9,ax,ay,az,dt);
      const i=k*17*3+16*3;atx+=this.AP[i]/4;aty+=this.AP[i+1]/4;atz+=this.AP[i+2]/4;
      for(let n=0;n<17;n++)this.armTip[n]=!emits?0:(mode==='mucus'?0.1+0.5*A:0.03+0.25*A);
      const aw=sp.armW*this.W;
      this.arm.fill(k,this.AP,k*17,cam.P,aw*1.25,aw*0.42,0.02,this.armTip);
      if(sp.id==='stygiomedusa'){
        const g2=this.arm.dyn,big=sp.giant?1:0;
        for(let l=0;l<17;l++){
          let v=l/16,rad=k*PI/2+.64*sin(7.*v-t*.67+k),o=14*(k*17+l);
          for(let m=0;m<3;m++){
            let r=cos(rad)*b[m]+sin(rad)*cc[m],s1=sin(rad)*b[m]-cos(rad)*cc[m];
            let ctr=P[m]+this.W*(r*(.18+.51*v+.25*big*v*v)+s1*.38*v*sin(9*v+t*.42)-a[m]*v*sp.armLen);
            let wide=aw*(.71-.24*v+.21*cos(v*19-t*.8)+.25*big*sin(PI*v))*s1;
            g2[o+m]=ctr+wide;g2[o+7+m]=ctr-wide;
          }
        }
      }
    }
    if(this.sto){this.place(this.sto,this.stoL,1-0.15*c,1+0.1*c);this.sto.normals();}
    if(this.fire)this.feu(dt);
    if(this.net)this.mailles();
    if(this.mate){
      // le compagnon tourne lentement entre les bras, à hauteur de la marge
      const m=this.mate,q=t*0.11+this.matePh,R=this.W*(0.9+0.25*Math.sin(t*0.07)),hh=-this.H*(0.6+0.5*Math.sin(t*0.05+1));
      const tp=[P[0]+(b[0]*Math.cos(q)+cc[0]*Math.sin(q))*R+a[0]*hh,P[1]+(b[1]*Math.cos(q)+cc[1]*Math.sin(q))*R+a[1]*hh,P[2]+(b[2]*Math.cos(q)+cc[2]*Math.sin(q))*R+a[2]*hh];
      for(let k=0;k<3;k++)m.pos[k]=tp[k];m.update(dt);for(const q of m.stars)this.stars.push(q);
    }
    // — Halo et éclairage des tissus par la lumière produite —
    if(!sig){
      for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
      if(A>0.04){
        const gl=sp.glow,e=1.1*A;
        this.setBio(0,P[0]+b[0]*this.W*0.7,P[1]+b[1]*this.W*0.7,P[2]+b[2]*this.W*0.7,3.2,gl[0]*e,gl[1]*e,gl[2]*e);
        this.setBio(1,P[0]-a[0]*this.H*0.3,P[1]-a[1]*this.H*0.3,P[2]-a[2]*this.H*0.3,2.4,gl[0]*e*0.7,gl[1]*e*0.7,gl[2]*e*0.7);
        if(this.NT)this.setBio(2,tipx,tipy,tipz,4,gl[0]*e,gl[1]*e,gl[2]*e);
        this.setBio(3,atx,aty,atz,3,gl[0]*e*0.5,gl[1]*e*0.5,gl[2]*e*0.5);
      }
    }
    for(const m of this.meshes)m.upload();
  }
  trompe(dt,c){
    const sp=this.sp,P=this.pos,a=this.ax,b=this.bx,PP=this.PP,pd=sp.ped,sg=pd.len*this.W/15,t=this.t;
    const top=this.H*(0.62+0.1*c);
    chainStep(PP,0,16,sg,2.6,0.12,0.25,time*0.6+3.1,-a[0],-a[1]-0.15,-a[2],P[0]+a[0]*top,P[1]+a[1]*top,P[2]+a[2]*top,dt);
    const g=this.ped.dyn,T=[0,0,0],n1=[0,0,0],n2=[0,0,0];
    for(let j=0;j<16;j++){
      const u=j/15,jm=Math.max(0,j-1),jp=Math.min(15,j+1);
      for(let k=0;k<3;k++)T[k]=PP[jp*3+k]-PP[jm*3+k];
      let l=Math.sqrt(T[0]*T[0]+T[1]*T[1]+T[2]*T[2])||1;T[0]/=l;T[1]/=l;T[2]/=l;
      const x=v3.cross(T,b);l=Math.sqrt(x[0]*x[0]+x[1]*x[1]+x[2]*x[2])||1;n1[0]=x[0]/l;n1[1]=x[1]/l;n1[2]=x[2]/l;const y=v3.cross(T,n1);
      // section : fine le long de la tige, renflée à la bouche ; une onde lente la parcourt
      const w=this.W*pd.w*(0.55+0.3*(1-u)+0.9*Math.exp(-Math.pow((u-0.93)/0.09,2)))*(1+0.08*Math.sin(t*1.7-u*9));
      for(let i=0;i<9;i++){const q=i/8*TAU,cq=Math.cos(q)*w,sq=Math.sin(q)*w,o=(j*9+i)*7;
        for(let k=0;k<3;k++)g[o+k]=PP[j*3+k]+n1[k]*cq+y[k]*sq;g[o+6]=0.03+0.25*this.glow*u;}
    }
    this.ped.normals();
  }
  feu(dt){
    // canaux : suivent la sous-face de la cloche ; des éclats courent vers la marge, seulement là où les phares portent
    const n=this.nFire,NV=this.NV,NU=this.NU,d=this.bell.dyn,F=this.FP,P=this.pos,t=this.t,q=[0,0,0];
    for(let k=0;k<n;k++){const i=Math.round(k/n*NU);
      for(let m=0;m<NV-2;m++){const o=((m+2)*(NU+1)+i)*7,f=(k*(NV-2)+m)*3;for(let c=0;c<3;c++)F[f+c]=P[c]+(d[o+c]-P[c])*0.97-d[o+3+c]*0.004;}
      this.fire.fill(k,F,k*(NV-2),cam.P,this.W*0.026,this.W*0.012,0.004);
    }
    const S=this.stars;
    for(let k=0;k<n;k++)for(let m=0;m<5;m++){
      const s=(t*0.21+k*0.618+m*0.2)%1,u=0.12+0.86*s,th=k/n*TAU;this.bellAt(th,u,-0.01,q);
      const L=this.lit(q);if(L<0.01)continue;
      const tw=Math.pow(0.5+0.5*Math.sin(t*9+k*3.1+m*7.7),3),hot=(k+m)%3;
      const col=hot===0?[1,0.86,0.3]:hot===1?[1,0.42,0.62]:[1,0.95,0.85];
      S.push([q[0],q[1],q[2],col[0],col[1],col[2],L*(0.35+1.6*tw)*Math.sin(PI*s),this.W*(0.016+0.01*tw)]);
    }
    // gonades : petites perles au milieu des canaux
    for(let k=0;k<n;k++){this.bellAt(k/n*TAU,0.5,-0.01,q);const L=this.lit(q);if(L>0.01)S.push([q[0],q[1],q[2],1,0.7,0.35,L*0.9,this.W*0.03]);}
  }
  mailles(){
    const n=this.nNet,N=this.NP,q=[0,0,0];
    for(let f=0;f<2;f++)for(let k=0;k<n;k++){const s=f?1:-1,kk=f*n+k;
      for(let m=0;m<20;m++){const v=0.04+0.95*m/19,th=k/n*TAU+s*1.25*v;this.bellAt(th,v,0.003*this.W,q);const o=(kk*20+m)*3;N[o]=q[0];N[o+1]=q[1];N[o+2]=q[2];}
      this.net.fill(kk,N,kk*20,cam.P,this.W*0.006,this.W*0.004,0.002);
    }
  }
  // Signatures lumineuses des coronates : des points sur la cloche, chacune à sa manière (fiches de l'atlas)
  signature(dt){
    const sp=this.sp,sig=sp.sig,S=this.stars,G=sp.glow,NU=this.NU,NV=this.NV,d=this.bell.dyn,t=this.t,T=this.sg.t,a0=this.sg.a;
    const jg=this.jg,g=jg/(NV-1),W=this.W,q=[0,0,0],cr=sp.crown,nl=cr?cr.n:16;
    const push=(x,e,s)=>{if(e>0.01)S.push([x[0],x[1],x[2],G[0],G[1],G[2],e*1.8,s*1.7]);};
    const vtx=(i,j)=>{const o=(j*(NU+1)+i)*7;return [d[o]+d[o+3]*0.004,d[o+1]+d[o+4]*0.004,d[o+2]+d[o+5]*0.004];};
    const glowV=(i,j,e)=>{const ii=((i%NU)+NU)%NU;d[(j*(NU+1)+ii)*7+6]+=2.2*e;if(ii===0)d[(j*(NU+1)+NU)*7+6]+=2.2*e;};
    let tot=0,fx=0,fy=0,fz=0;
    if(sig==='dots'){
      // Nausithoe : des points tapissent le dôme ; l'onde monte des lappets au sillon, puis s'y partage en deux
      for(const p of this.dots){let e=0.05*Math.pow(0.5+0.5*Math.sin(t*1.3+p.ph),4);
        if(T<3.6&&T>p.d)e+=1.3*Math.exp(-(T-p.d)*0.9)*Math.pow(0.5+0.5*Math.sin(T*23+p.ph*7),2);push(vtx(p.i,p.j),e,W*0.022);tot+=e;}
      if(T<0.7){const jf=NV-1-(NV-1-jg)*T/0.7;
        for(let j=jg;j<NV;j++){const w=Math.exp(-Math.pow((j-jf)/1.6,2));this.bellAt(a0,j/(NV-1),0.004,q);push(q,1.6*w,W*0.03);glowV(Math.round(a0/TAU*NU),j,1.2*w);tot+=w;fx=q[0];fy=q[1];fz=q[2];}}
      else if(T<4.2){const f=1-(T-0.7)/3.5;
        for(const s of [1,-1])for(let m=0;m<9;m++){const th=a0+s*(2.3*(T-0.7)-m*0.09),e=1.7*f*(1-m/9);this.bellAt(th,g,0.004,q);push(q,e,W*(0.03-0.002*m));glowV(Math.round(th/TAU*NU),jg,e*0.8);tot+=e*0.2;fx=q[0];fy=q[1];fz=q[2];}}
    }else if(sig==='vee'){
      // Paraphyllina : un V de lumière s'allume sur la marge de chaque lappet
      const env=T<4?(T<0.15?T/0.15:Math.exp(-(T-0.15)*0.8)):0,idle=0.025*(0.5+0.5*Math.sin(t*0.9));
      for(let k=0;k<nl;k++){const th0=(k/nl)*TAU,fl=Math.pow(0.5+0.5*Math.sin(T*17+k*2.3),2);
        for(let m=0;m<=8;m++){const arm=m<4?-1:m>4?1:0,s=Math.abs(m-4)/4,th=th0+arm*s*0.62*PI/nl,v=1-s*(1-g-0.1)*0.9;
          this.bellAt(th,v,0.004,q);const e=idle+env*(0.6+0.8*fl)*(1-0.3*s);push(q,e,W*0.017);tot+=e*0.05;
          if(env>0.05)glowV(Math.round(th/TAU*NU),Math.round(v*(NV-1)),0.6*e);}}
      if(env>0)this.bellAt(a0,0.95,0,q),fx=q[0],fy=q[1],fz=q[2];
    }else if(sig==='groove'){
      // Periphylla : la lumière naît au sillon coronal et court sur les lappets ; touchée, la cloche scintille
      const env=T<4?(T<0.2?T/0.2:Math.exp(-(T-0.2)*0.8)):0;
      for(let m=0;m<64;m++){const th=m/64*TAU,e=0.05*(0.5+0.5*Math.sin(th*3-t*0.8))+env*1.1*(0.55+0.45*Math.sin(th*8+t*9));
        this.bellAt(th,g,0.004,q);push(q,e,W*0.018);if(m%4===0)glowV(Math.round(m/64*NU),jg,e*0.7);tot+=e*0.03;}
      for(let k=0;k<nl;k++){const th=(k/nl)*TAU,dl=((k/nl+1-a0/TAU)%1)*1.2,e=env>0?env*1.4*sstep(dl,dl+0.15,T)*Math.pow(0.5+0.5*Math.sin(T*13+k),2):0;
        this.bellAt(th,0.97,0.004,q);push(q,e+0.02,W*0.022);}
      if(env>0)for(const p of this.dots){const e=env*1.5*Math.pow(0.5+0.5*Math.sin(T*30+p.ph*13),8);push(vtx(p.i,p.j),e,W*0.015);}
      if(env>0){this.bellAt(a0,g,0,q);fx=q[0];fy=q[1];fz=q[2];}
    }else if(sig==='spread'){
      // Periphyllopsis : d'abord des points, puis une vague qui s'étale sur la surface
      if(T<1.6)for(const p of this.dots){const e=T>p.d*2?1.2*Math.pow(0.5+0.5*Math.sin(T*26+p.ph*9),3)*(1-T/1.6):0;push(vtx(p.i,p.j),e,W*0.02);tot+=e*0.1;}
      if(T>0.9&&T<5){const R=(T-0.9)*0.55,f=1-(T-0.9)/4.1,v0=this.sg.v;
        for(let j=1;j<NV;j++){const v=j/(NV-1);for(let i=0;i<NU;i+=2){let dth=Math.abs(i/NU*TAU-a0)%TAU;if(dth>PI)dth=TAU-dth;
          const dist=Math.hypot(dth*0.42*Math.sin(Math.max(0.15,v)*PI*0.5),v-v0),w=Math.exp(-Math.pow((dist-R)/0.06,2))*f;
          if(w>0.02){glowV(i,j,1.1*w);glowV(i+1,j,1.1*w);if(w>0.25&&(i%6===0)&&(j%2===0)){const x=vtx(i,j);push(x,1.3*w,W*0.02);fx=x[0];fy=x[1];fz=x[2];}tot+=w*0.01;}}}}
    }
    // éclairage des tissus et du décor voisin par la signature
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    const k=Math.min(1.6,tot);this.glow=Math.max(this.glow,Math.min(1,tot*0.5));
    if(k>0.03){this.setBio(0,fx,fy,fz,5,G[0]*k,G[1]*k,G[2]*k);const P=this.pos;this.setBio(1,P[0],P[1],P[2],3,G[0]*k*0.4,G[1]*k*0.4,G[2]*k*0.4);}
  }
}
const gelPool={};
function getGel(sp){
  if(!gelPool[sp.id]){const a=new Gel(sp);gelPool[sp.id]=a;animals.push(a);a.alive=false;}
  return gelPool[sp.id];
}

// ═══════════════ Faune ajoutée au lot P1 ═══════════════
// Ces animaux ne nagent pas seuls : le voyage les déplace (dérive, entrée hors du hublot). Leur direction de nage se déduit
// donc de leur déplacement (cap), lissée ; leur vitesse propre reste nulle pour ne pas les pousser le long de l'axe imposé.
// La dérive fixée par le voyage donne le cap ; le balancement du trajet ne fait que l'infléchir, et l'animal flâne un peu.
function cap(a,dt,rate=1.4){
  const P=a.pos,L=a.lastP;a.lastP=P.slice();if(!L||dt<=0)return 0;
  const dx=P[0]-L[0],dy=P[1]-L[1],dz=P[2]-L[2],l=Math.hypot(dx,dy,dz);if(l>2)return 0;
  let g=a.drift&&v3.len(a.drift)>1e-4?v3.norm([a.drift[0],a.drift[1]*0.3,a.drift[2]]):l>1e-6?[dx/l,dy/l*0.4,dz/l]:a.hd;
  const w=0.35*Math.sin(a.t*0.13+(a.phase||0))+0.12*Math.sin(a.t*0.31),c=Math.cos(w),s=Math.sin(w);
  g=v3.norm([g[0]*c-g[2]*s,g[1]+0.12*Math.sin(a.t*0.21),g[0]*s+g[2]*c]);
  a.hd=v3.norm(v3.lerp(a.hd,g,1-Math.exp(-rate*dt)));
  return l/dt;
}
function cap0(a,d){const s=a.drift&&v3.len(a.drift)>1e-4?a.drift:d,h=[s[0],s[1]*0.25,s[2]];return v3.len(h)>0.05?v3.norm(h):[1,0,0];}
function frame3(f){const r=v3.norm(Math.abs(f[1])>0.97?v3.cross(f,[1,0,0]):v3.cross(f,[0,1,0]));return {f,r,u:v3.cross(r,f)};}
// Un maillage fait de petites pièces indépendantes (bractées, carapaces) : nPiece grilles nu×nv sans couture entre elles
function pieces(nPiece,nu,nv){
  const m=new Mesh(),idx=[];
  for(let p=0;p<nPiece;p++)for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=p*nu*nv+j*nu+i;idx.push(a,a+1,a+nu,a+1,a+nu+1,a+nu);}
  m.init(nPiece*nu*nv,new Uint16Array(idx));m.nu=nu;m.nv=nv;return m;
}
// normales d'un maillage en pièces (chaque pièce est une petite grille)
function pieceNormals(m,nPiece){
  const nu=m.nu,nv=m.nv,d=m.dyn;
  for(let p=0;p<nPiece;p++)for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const B=p*nu*nv,im=Math.max(0,i-1),ip=Math.min(nu-1,i+1),jm=Math.max(0,j-1),jp=Math.min(nv-1,j+1);
    const a=(B+j*nu+im)*7,b=(B+j*nu+ip)*7,c=(B+jm*nu+i)*7,e=(B+jp*nu+i)*7;
    const ux=d[b]-d[a],uy=d[b+1]-d[a+1],uz=d[b+2]-d[a+2],vx=d[e]-d[c],vy=d[e+1]-d[c+1],vz=d[e+2]-d[c+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),o=(B+j*nu+i)*7;
    d[o+3]=nx*l;d[o+4]=ny*l;d[o+5]=nz*l;
  }
}
// éclairement d'un point par les phares (pour les reflets : sans phares, rien)
function litBy(p){let s=0;for(let l=0;l<2;l++){const dx=p[0]-lampPos[l*3],dy=p[1]-lampPos[l*3+1],dz=p[2]-lampPos[l*3+2],dl=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
  const c=(dx*lampAim[0]+dy*lampAim[1]+dz*lampAim[2])/dl;s+=(0.13+0.87*sstep(0.86,0.99,c))/(1+0.041*dl*dl);}return s*0.5*lampEff;}

// ── Praya dubia, siphonophore géant ─────────────────────────────
// Deux cloches nageuses en tête, puis une tige de plusieurs dizaines de mètres (ici une quinzaine d'unités) où se répètent
// les cormidies : une bractée transparente, un gastrozoïde, un filament pêcheur. La lumière court le long de la tige, de proche en proche.
class Praya extends Animal{
  constructor(){
    super();this.kind='sipho';this.pickR=2.2;this.viewD=6.7;this.minD=2.2;this.maxD=22;this.reach=0.4;
    const N=this.N=150,NC=this.NC=46;this.seg=0.1;this.SP=f32(N*3);this.hd=[1,0,0];this.waves=[];this.nextWave=rnd(3,6);this.stars=[];
    // cloches nageuses
    this.bells=[0,1].map(()=>{const g=new Grid(17,11,true,false);
      for(let j=0;j<11;j++)for(let i=0;i<17;i++){const v=j/10;g.st(i,j,i/16,v,0.78,0.88,0.95,0.07+0.13*Math.pow(Math.sin(PI*v),0.5)+0.08*v);}
      g.commit();g.mat={gel:[2.4,1.3,0.2,0.85],gel2:[2.6,0.3,0.9,0.25],pat:[4,0,0.6,0],emis:[0.3,0.75,1],opaque:false,two:true};return g;});
    // tige
    this.stem=new Ribbons([N]);for(let n=0;n<N;n++)this.stem.st(0,n,n/(N-1),0.42,0.74,1,0.45-0.15*n/N);this.stem.commit();
    this.stem.mat={gel:[1.2,0.6,0.3,0.4],pat:[0,0,0,0],emis:[0.35,0.8,1],opaque:false,two:false};this.stemE=f32(N);
    // bractées
    // chacune est un capuchon de gel : presque rien au milieu, la lumière tient dans le bord, le canal et les nervures (motif 24)
    this.br=pieces(NC,9,7);for(let p=0;p<NC;p++)for(let j=0;j<7;j++)for(let i=0;i<9;i++)this.br.sv(p*63+j*9+i,i/8,j/6,0.5,0.76,0.95,0.13);
    this.br.commit();this.br.mat={gel:[2.2,1.2,0.2,0.9],pat:[24,0,0,0],emis:[0.3,0.75,1],opaque:false,two:true};
    // filaments pêcheurs
    this.TK=12;this.TP=f32(NC*this.TK*3);this.tent=new Ribbons(new Array(NC).fill(this.TK));
    for(let c=0;c<NC;c++)for(let n=0;n<this.TK;n++)this.tent.st(c,n,n/(this.TK-1),0.45,0.72,1,0.42-0.25*n/this.TK);
    this.tent.commit();this.tent.mat={gel:[1.2,0.5,0.3,0.3],pat:[0,0,0,0],emis:[0.35,0.8,1],opaque:false,two:false};this.tE=f32(this.TK);
    this.cE=f32(NC);this.meshes=[this.tent,this.stem,this.br,...this.bells];this.flash=0;
  }
  spawn(p,d){
    this.pos=p.slice();this.alive=true;this.lastP=null;this.hd=cap0(this,d);
    const back=v3.mul(this.hd,-1);
    // la tige part déjà en ondulations (le chemin des cloches), pas en ligne droite
    for(let n=0;n<this.N;n++)for(let c=0;c<3;c++)this.SP[n*3+c]=p[c]+back[c]*(0.32+n*this.seg*0.93)+(c===1?0.45*Math.sin(n*0.085)-0.0012*n*n*this.seg:0)+0.25*Math.sin(n*0.05+1)*(c===1?0:Math.abs(back[2-c]||0));
    for(let m=0;m<this.NC;m++){const n=this.cor(m);for(let k=0;k<this.TK;k++)for(let c=0;c<3;c++)this.TP[(m*this.TK+k)*3+c]=this.SP[n*3+c]-(c===1?k*0.05:0);}
    this.waves=[];this.update(0.001);
  }
  cor(m){return 5+m*3;}
  stim(){this.waves.push({s:0,v:9,a:1.4,t:0},{s:0,v:5.5,a:0.9,t:-0.5});this.flash=1;ping(220,0.03);return true;}
  update(dt){
    this.t+=dt;const t=this.t,S=this.SP,N=this.N,sg=this.seg;cap(this,dt,0.8);
    const F=frame3(this.hd),f=F.f,r=F.r,u=F.u;this.flash*=Math.exp(-dt*0.5);
    // les cloches nagent en lacets lents : la tige garde la trace de leur chemin et ondule
    const P=v3.add(this.pos,v3.add(v3.mul(u,0.32*Math.sin(t*0.42)),v3.mul(r,0.3*Math.sin(t*0.29+1))));
    // cloches : deux ellipsoïdes côte à côte, contraction légère
    const pul=0.5+0.5*Math.sin(t*2.1),sq=1-0.06*pul;
    this.bells.forEach((g,k)=>{const sd=k?1:-1,d=g.dyn,c=v3.add(P,v3.add(v3.mul(r,sd*0.14),v3.mul(u,0.03*sd)));
      for(let j=0;j<11;j++){const v=j/10,ph=v*PI*0.92,rr=0.16*Math.sin(ph)*sq*(1+0.12*Math.sin(ph*2)),zz=0.24*Math.cos(ph)-0.04;
        for(let i=0;i<17;i++){const q=i/16*TAU,o=(j*17+i)*7,x=Math.cos(q)*rr*(1.1-0.25*sd*Math.cos(q)),y=Math.sin(q)*rr;
          for(let a=0;a<3;a++)d[o+a]=c[a]+f[a]*zz+r[a]*x+u[a]*y;d[o+6]=0.05+0.3*this.flash*v;}}
      g.normals();});
    // tige : chaque maillon suit le précédent à longueur constante ; repos derrière les cloches, légère retombée, courant
    for(let c=0;c<3;c++)S[c]=P[c]-f[c]*0.3;
    for(let n=1;n<N;n++){const i=n*3,j=i-3;flow(S[i],S[i+1],S[i+2],time*0.6+n*0.02,FL);
      let x=S[i]-S[j]+FL[0]*dt*1.4-f[0]*0.004,y=S[i+1]-S[j+1]+FL[1]*dt*1.4-0.0025-f[1]*0.004,z=S[i+2]-S[j+2]+FL[2]*dt*1.4-f[2]*0.004;
      const l=sg/(Math.sqrt(x*x+y*y+z*z)||1);S[i]=S[j]+x*l;S[i+1]=S[j+1]+y*l;S[i+2]=S[j+2]+z*l;}
    // ondes lumineuses : spontanées de temps en temps, fortes si on la touche
    this.nextWave-=dt;if(this.nextWave<=0){this.nextWave=rnd(4.5,8);this.waves.push({s:0,v:rnd(6,8),a:rnd(0.5,0.8),t:0});}
    for(const w of this.waves){w.t+=dt;if(w.t>0)w.s=w.t*w.v;}this.waves=this.waves.filter(w=>w.s<this.NC+8);
    const E=this.cE;let best=[];this.stars.length=0;
    for(let m=0;m<this.NC;m++){let e=0.45+1.1*Math.pow(0.5+0.5*Math.sin(m*0.62-t*2.2),7)+0.08*Math.sin(m*0.9+t*0.7);for(const w of this.waves)if(w.t>0){const q=(m-w.s)/2.2;e+=w.a*Math.exp(-q*q)*(0.6+0.4*Math.sin(m*2.3+t*7));}E[m]=e;}
    for(let n=0;n<N;n++){const m=(n-5)/3;let e=0.18+0.7*Math.pow(0.5+0.5*Math.sin(m*0.62-t*2.2),7);for(const w of this.waves)if(w.t>0){const q=(m-w.s)/2.6;e+=0.9*w.a*Math.exp(-q*q);}this.stemE[n]=e;}
    this.stem.fill(0,S,0,cam.P,0.011,0.006,0,this.stemE);
    // perles de la tige : entre deux cormidies, de petits points qui portent l'onde
    for(let n=4;n<N;n+=1){if(n%3===2)continue;const i=n*3,e=this.stemE[n];this.stars.push([S[i],S[i+1],S[i+2],0.3,0.78,1,0.55*e,0.016+0.008*Math.min(1,e)]);}
    // cormidies
    const bd=this.br.dyn,TP=this.TP,K=this.TK;
    for(let m=0;m<this.NC;m++){
      const n=this.cor(m),i=n*3,ip=Math.min(N-1,n+1)*3,im=(n-1)*3;
      let T=v3.norm([S[ip]-S[im],S[ip+1]-S[im+1],S[ip+2]-S[im+2]]),Sd=v3.norm(v3.cross(T,[0,1,0])),U=v3.cross(Sd,T);
      const c=[S[i],S[i+1],S[i+2]],tw=0.35*Math.sin(m*1.7+t*0.3),e=E[m];
      const cs=Math.cos(tw),sn=Math.sin(tw),S2=v3.add(v3.mul(Sd,cs),v3.mul(U,sn)),U2=v3.sub(v3.mul(U,cs),v3.mul(Sd,sn));
      const lu=e/(1+0.45*e);   // la lumière sature doucement : une crête d'onde reste bleue
      for(let j=0;j<7;j++)for(let k=0;k<9;k++){const aa=k/4-1,bb=j/6,o=(m*63+j*9+k)*7,bl=0.19,bw=0.085*Math.sqrt(Math.max(0.02,1-Math.pow(Math.abs(bb*1.7-0.75),2.6)));
        for(let q=0;q<3;q++)bd[o+q]=c[q]+T[q]*(bb-0.3)*bl+S2[q]*aa*bw+U2[q]*(0.075*(1-aa*aa)*Math.sin(PI*Math.min(1,0.25+0.7*bb))+0.02);bd[o+6]=lu;}
      // filament : chaîne qui pend et suit l'eau
      chainStep(TP,m*K,K,0.055,2.2,0.08,0.7,time*0.8+m*0.7,-U[0]*0.2,-1,-U[2]*0.2,c[0]-U[0]*0.02,c[1]-U[1]*0.02,c[2]-U[2]*0.02,dt);
      for(let k=0;k<K;k++)this.tE[k]=e*0.6*(1-k/K);
      this.tent.fill(m,TP,m*K,cam.P,0.005,0.0018,0,this.tE);
      const g=v3.add(c,v3.mul(U2,0.06));this.stars.push([g[0],g[1],g[2],0.22,0.68,1,lu*0.62,0.05+0.02*Math.min(1,e)]);
      this.stars.push([c[0],c[1],c[2],0.45,0.86,1,lu*1.25,0.02]);
      for(let k=1;k<K;k+=2){const o=(m*K+k)*3;this.stars.push([TP[o],TP[o+1],TP[o+2],0.32,0.74,1,e*0.75*(1-0.7*k/K),0.014]);}
      if(e>0.3)best.push([e,g]);
      // gastrozoïde : une petite perle orangée que les phares révèlent
      const gz=v3.sub(c,v3.mul(U,0.03)),L=litBy(gz);if(L>0.02)this.stars.push([gz[0],gz[1],gz[2],1,0.62,0.38,L*0.9,0.018]);
    }
    pieceNormals(this.br,this.NC);
    // le front des ondes éclaire les tissus voisins
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    best.sort((a,b)=>b[0]-a[0]);for(let k=0;k<Math.min(4,best.length);k++){const [e,g]=best[k];this.setBio(k,g[0],g[1],g[2],6,0.3*e,0.75*e,1.1*e);}
    this.glow=best.length?Math.min(1,best[0][0]):0.05;
    for(const m of this.meshes)m.upload();
  }
}

// ── Poissons : une seule classe, réglée par espèce ─────────────────
// Le corps suit une table de profil : [abscisse (0 museau, 1 pointe de la queue), dos, ventre, demi-largeur], en fractions de la longueur L.
// La peau, l'œil et les nageoires ont leur matière dans FS_T (motifs 20, 21, 22). Aucun de ces cinq poissons ne porte d'organe lumineux :
// ils n'émettent rien, toute leur lumière vient des phares (écailles, mucus, chair translucide, rayons des nageoires).
// peau : 0 chair translucide, 1 écailles, 2 petites écailles d'anguille, 3 peau nue à mucus. raies : nombre de rayons dessinés.
const POISSONS={
 // Pseudoliparis swirei : têtard sans écailles, rose translucide, foie visible, dorsale et anale continues, pectorale à deux lobes
 limace:{L:1.15,peau:0,rang:56,amp:0.05,waves:0.9,freq:2.2,dos:[0.86,0.6,0.62],ventre:[0.95,0.76,0.77],alpha:0.6,
  prof:[[0,.02,.022,.034],[.025,.05,.045,.072],[.08,.079,.068,.098],[.15,.09,.08,.104],[.24,.083,.08,.088],[.38,.054,.056,.05],[.58,.032,.032,.024],[.78,.017,.017,.011],[.93,.007,.007,.004],[1,.001,.001,.001]],
  nag:[{b:1,s:[.21,1],h:.044,raies:55},{b:-1,s:[.36,1],h:.038,raies:46}],finA:.4,
  pect:[{s:.2,h:-.2,len:.135,a:[-.75,.55],raies:17,out:.75},{s:.165,h:-.72,len:.085,a:[-1.35,-.95],raies:5,out:.4}],
  oeil:[.075,.34,.0085,0],ouie:.175,bouche:[.045,-.3],organes:1},
 // Eptatretus deani : ni mâchoire, ni nageoire paire, œil caché ; barbillons, ouvertures branchiales, rangée de pores à mucus
 myxine:{L:1.3,peau:3,rang:90,amp:0.085,waves:1.35,freq:3.4,dos:[0.115,0.066,0.085],ventre:[0.2,0.125,0.15],alpha:1,
  prof:[[0,.012,.01,.013],[.02,.02,.018,.02],[.08,.027,.026,.025],[.25,.033,.033,.029],[.6,.034,.034,.028],[.8,.03,.03,.02],[.92,.026,.024,.009],[.98,.014,.012,.004],[1,.003,.003,.001]],
  nag:[{b:1,s:[.84,1],h:.012,raies:30},{b:-1,s:[.8,1],h:.012,raies:36}],finA:.75,pect:[],oeil:null,ouie:0,bouche:null,
  fils:[-1.25,-.75,-.25,.25,.75,1.25].map(a=>({s:.004,a,len:.032,w:.0032,av:1}))},
 // Synaphobranchus kaupii : la dorsale naît bien en arrière de l'anus, l'anale est plus haute ; bord clair à l'avant ; bouche fendue au-delà de l'œil
 anguille:{L:1.7,peau:2,rang:150,amp:0.065,waves:1.5,freq:3.0,dos:[0.2,0.165,0.14],ventre:[0.31,0.27,0.235],alpha:1,
  prof:[[0,.004,.005,.004],[.025,.012,.012,.0105],[.06,.02,.019,.016],[.11,.025,.024,.019],[.2,.027,.028,.02],[.35,.026,.027,.019],[.6,.02,.021,.012],[.85,.01,.011,.005],[1,.001,.001,.001]],
  nag:[{b:1,s:[.42,1],h:.017,raies:110},{b:-1,s:[.3,1],h:.024,raies:120}],finA:.6,pect:[{s:.135,h:-.05,len:.05,a:[-.4,.4],raies:14,out:.5}],
  oeil:[.043,.3,.0078,.6],ouie:.128,bouche:[.066,-.22]},
 // Coryphaenoides armatus : grosse tête, première dorsale haute à épine, seconde très basse, anale plus haute, queue en fouet sans caudale, barbillon
 grenadier:{L:1.5,peau:1,rang:78,amp:0.045,waves:0.85,freq:2.0,dos:[0.2,0.165,0.145],ventre:[0.3,0.265,0.25],alpha:1,pique:.1,
  prof:[[0,.008,.012,.012],[.018,.026,.026,.03],[.055,.05,.048,.048],[.11,.072,.064,.058],[.18,.085,.073,.06],[.27,.076,.068,.05],[.42,.05,.047,.031],[.62,.026,.025,.016],[.82,.011,.011,.006],[1,.001,.001,.001]],
  nag:[{b:1,s:[.19,.275],h:.1,raies:11,haute:1},{b:1,s:[.36,1],h:.014,raies:112},{b:-1,s:[.29,1],h:.033,raies:115}],finA:.72,pect:[{s:.2,h:.12,len:.12,a:[-.2,.3],raies:18,out:.38}],
  oeil:[.082,.34,.0225,1],ouie:.178,bouche:[.075,-.62],
  fils:[{s:.06,a:-1.57,len:.03,w:.0026},{s:.2,a:-1.95,len:.12,w:.003,ar:1},{s:.2,a:-1.19,len:.12,w:.003,ar:1}]},
 thalasso:{L:0.62,peau:2,rang:80,amp:0.06,waves:0.9,freq:3.2,dos:[0.24,0.13,0.09],ventre:[0.4,0.25,0.19],alpha:1,
  prof:[[0,.02,.02,.025],[.03,.055,.05,.05],[.1,.095,.085,.08],[.2,.11,.105,.085],[.4,.09,.09,.055],[.7,.045,.045,.024],[.9,.02,.02,.009],[1,.002,.002,.001]],
  nag:[{b:1,s:[.25,1],h:.06,raies:44},{b:-1,s:[.45,1],h:.05,raies:32}],finA:.7,pect:[{s:.24,h:-.1,len:.13,a:[-.5,.5],raies:15,out:.5}],
  oeil:[.08,.35,.014,.7],ouie:.21,bouche:[.07,-.35]}
};
// profil lissé (Hermite, pentes nulles aux extrêmes) lu une fois pour toutes
function profilPoisson(P,s,k){let i=0;while(i<P.length-2&&s>P[i+1][0])i++;
  const g=(a)=>a<=0||a>=P.length-1?0:((P[a+1][k]-P[a][k])*(P[a][k]-P[a-1][k])<=0?0:(P[a+1][k]-P[a-1][k])/(P[a+1][0]-P[a-1][0]));
  const a=P[i],b=P[i+1],h=b[0]-a[0],t=clamp((s-a[0])/h,0,1),t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*h*(i?g(i):(b[k]-a[k])/h*1.8)+(3*t2-2*t3)*b[k]+(t3-t2)*h*g(i+1);}
class Poisson extends Animal{
  constructor(id){
    super();const q=this.q=POISSONS[id];this.kind='poisson';this.pickR=Math.max(0.5,q.L*0.55);this.viewD=q.L*2.6;this.minD=q.L*0.9;this.maxD=q.L*12;
    this.hd=[1,0,0];this.stars=[];const NI=this.NI=25,NJ=this.NJ=46,clair=q.alpha<0.9;
    // anneaux plus serrés vers la tête, où la forme change vite
    this.SV=f32(NJ);this.PR=f32(NJ*3);for(let j=0;j<NJ;j++){const s=this.SV[j]=Math.pow(j/(NJ-1),1.45);for(let k=0;k<3;k++)this.PR[j*3+k]=Math.max(.0008,profilPoisson(q.prof,s,k+1))*q.L;}
    this.body=new Grid(NI,NJ,true,false);
    for(let j=0;j<NJ;j++)for(let i=0;i<NI;i++){const w=sstep(.35,-.75,Math.sin(i/(NI-1)*TAU));
      const c=[0,1,2].map(k=>q.dos[k]+(q.ventre[k]-q.dos[k])*w);this.body.st(i,j,i/(NI-1),this.SV[j],c[0],c[1],c[2],q.alpha);}
    this.body.commit();this.body.mat={gel:[clair?2.2:1.6,clair?1.1:0.3,0.25,q.peau===3?1.5:1],pat:[20,q.peau,q.rang,q.ouie],emis:q.bouche?[q.bouche[0],q.bouche[1],0]:[0,0,0],opaque:!clair,two:clair};
    const mem=(nu,nv,raies,teinte,al)=>{const g=new Grid(nu,nv,false,false);for(let j=0;j<nv;j++)for(let i=0;i<nu;i++)g.st(i,j,i/(nu-1),j/(nv-1),q.dos[0]*teinte,q.dos[1]*teinte,q.dos[2]*teinte,al);
      g.commit();g.mat={gel:[1.8,1.1,0.3,0.6],pat:[22,raies,clair?1:0,0],emis:[0,0,0],opaque:false,two:true};return g;};
    this.nag=q.nag.map(n=>{const g=mem(n.haute?9:40,4,n.raies,1.25,q.finA);g.def=n;return g;});
    this.pect=[];for(const p of q.pect)for(const sd of [1,-1]){const g=mem(9,6,p.raies,1.3,q.finA);g.def=p;g.sd=sd;this.pect.push(g);}
    this.yeux=[];if(q.oeil)for(const sd of [1,-1]){const g=new Grid(17,7,true,false);for(let j=0;j<7;j++)for(let i=0;i<17;i++)g.st(i,j,i/16,j/6,q.dos[0],q.dos[1],q.dos[2],1);
      g.commit();g.sd=sd;g.mat={gel:[1.5,0,0,1],pat:[21,q.oeil[3],0,0],emis:[0,0,0],opaque:true,two:false};this.yeux.push(g);}
    this.visc=[];if(q.organes)for(const [s,h,lo,ha,c] of [[.215,-.3,.062,.034,[.86,.36,.3]],[.285,-.42,.04,.024,[.5,.2,.22]]]){const g=new Grid(13,9,true,false);for(let j=0;j<9;j++)for(let i=0;i<13;i++)g.st(i,j,i/12,j/8,...c,1);
      g.commit();g.def={s,h,lo,ha};g.mat={gel:[1.4,.4,0,.5],pat:[23,0,0,0],emis:[0,0,0],opaque:true,two:false};this.visc.push(g);}
    // du plus profond au plus proche ; les yeux avant la chair translucide, qui couvre celui de l'autre côté
    this.meshes=[...this.visc,...this.yeux,...(clair?[]:[this.body]),...this.nag,...(clair?[this.body]:[]),...this.pect];
    if(q.fils){const n=q.fils.length;this.BP=f32(n*7*3);this.fils=new Ribbons(new Array(n).fill(7));for(let k=0;k<n;k++)for(let m=0;m<7;m++)this.fils.st(k,m,m/6,q.ventre[0]*1.3,q.ventre[1]*1.3,q.ventre[2]*1.3,0.92-0.35*m/6);
      this.fils.commit();this.fils.mat={gel:[1.3,0.5,0.3,0.4],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};this.meshes.push(this.fils);}
    this.SP=f32(NJ*3);this.SD=f32(NJ*3);this.UP=f32(NJ*3);this.ph=rnd(0,TAU);this.dash=0;this.o={c:[0,0,0],r:[0,0,0],u:[0,0,0],d:0,v:0,w:0};
  }
  spawn(p,d){this.pos=p.slice();this.alive=true;this.lastP=null;this.hd=cap0(this,d);this.update(0.001);}
  stim(){this.dash=1.6;ping(180,0.02);return true;}
  // repère du corps à l'abscisse s : centre, côté, haut, demi-hauteurs et demi-largeur
  a(s){const x=Math.pow(clamp(s,0,1),1/1.45)*(this.NJ-1),j=Math.min(this.NJ-2,Math.floor(x)),k=x-j,o=this.o,m=(T,c)=>T[j*3+c]*(1-k)+T[j*3+3+c]*k;
    for(let c=0;c<3;c++){o.c[c]=m(this.SP,c);o.r[c]=m(this.SD,c);o.u[c]=m(this.UP,c);}o.d=m(this.PR,0);o.v=m(this.PR,1);o.w=m(this.PR,2);return o;}
  update(dt){
    this.t+=dt;const q=this.q,P=this.pos,t=this.t,NJ=this.NJ,NI=this.NI;const sp=cap(this,dt,1.1);
    this.dash=Math.max(0,this.dash-dt);this.ph+=dt*q.freq*(1+1.8*this.dash+Math.min(2,sp*2));
    const F=frame3(this.hd),f=F.f,r=F.r,u=F.u,S=this.SP,SD=this.SD,UP=this.UP,L=q.L,pq=q.pique||0;
    // colonne : ondulation latérale dont l'amplitude croît vers la queue ; le grenadier nage tête légèrement basse
    for(let j=0;j<NJ;j++){const s=this.SV[j],A=q.amp*L*(0.15+Math.pow(s,1.3))*(1+0.6*this.dash),lat=A*Math.sin(TAU*q.waves*s-this.ph),vy=L*(0.02*Math.sin(t*0.7+s*2)+pq*(s-.35));
      for(let c=0;c<3;c++)S[j*3+c]=P[c]+f[c]*L*(0.35-s)+r[c]*lat+u[c]*vy;}
    const d=this.body.dyn;
    for(let j=0;j<NJ;j++){const jm=Math.max(0,j-1)*3,jp=Math.min(NJ-1,j+1)*3,J=j*3;
      const T=v3.norm([S[jm]-S[jp],S[jm+1]-S[jp+1],S[jm+2]-S[jp+2]]),sd=v3.norm(v3.cross(T,u)),up=v3.cross(sd,T);
      for(let c=0;c<3;c++){SD[J+c]=sd[c];UP[J+c]=up[c];}
      const rd=this.PR[J],rv=this.PR[J+1],rw=this.PR[J+2];
      for(let i=0;i<NI;i++){const a=i/(NI-1)*TAU,ca=Math.cos(a)*rw,sa=Math.sin(a)*(Math.sin(a)>0?rd:rv),o=(j*NI+i)*7;
        for(let c=0;c<3;c++)d[o+c]=S[J+c]+sd[c]*ca+up[c]*sa;d[o+6]=0;}}
    this.body.normals();
    // nageoires impaires : une membrane tendue sur ses rayons, qui ondule doucement
    for(const g of this.nag){const n=g.def,gd=g.dyn,nu=g.nu,nv=g.nv,fin=n.s[1]>.97;
      for(let i=0;i<nu;i++){const e=i/(nu-1),s=n.s[0]+(n.s[1]-n.s[0])*e,o=this.a(s);
        const h=L*n.h*(n.haute?Math.pow(1-e,.8)*Math.min(1,.45+e*9):Math.min(1,Math.pow(e*7,.7))*(fin?1-.55*e:Math.pow(Math.max(0,Math.sin(PI*Math.min(1,.5+.5*e))),.5)));
        const base=n.b>0?o.d:o.v,rec=n.haute?.55:.3;
        for(let k=0;k<nv;k++){const z=k/(nv-1),hh=base*.93+h*z,wv=.16*h*z*Math.sin(t*3+s*15*(n.b>0?1:1.2)),K=(k*nu+i)*7,ar=-h*z*rec-(fin&&e>.94?(e-.94)*L*.35:0);
          for(let c=0;c<3;c++)gd[K+c]=o.c[c]+o.u[c]*n.b*hh+o.r[c]*wv+f[c]*ar;gd[K+6]=0;}}
      g.normals();}
    // pectorales : un éventail attaché au flanc, qui bat lentement
    for(const g of this.pect){const p=g.def,gd=g.dyn,sd=g.sd,o=this.a(p.s),cw=Math.sqrt(1-p.h*p.h),hb=p.h>0?o.d:o.v,bat=p.out+.28*Math.sin(t*(1.7+this.dash)+sd*.4)*(1+.5*this.dash);
      for(let i=0;i<g.nu;i++){const e=i/(g.nu-1),an=p.a[0]+(p.a[1]-p.a[0])*e,le=p.len*L*(.62+.38*Math.sin(PI*(.12+.76*e))),cb=Math.cos(bat+.25*Math.sin(t*1.7-e*2)),sb=Math.sin(bat+.25*Math.sin(t*1.7-e*2));
        for(let k=0;k<g.nv;k++){const z=k/(g.nv-1),K=(k*g.nu+i)*7,l=le*z,w=(e-.5)*.02*L;
          for(let c=0;c<3;c++)gd[K+c]=o.c[c]+o.r[c]*sd*(cw*o.w*.97+l*sb*(1-.2*z))+o.u[c]*(p.h*hb+w+l*cb*Math.sin(an))-f[c]*l*cb*Math.cos(an);gd[K+6]=0;}}
      g.normals();}
    // yeux : deux dômes enchâssés dans la tête
    for(const g of this.yeux){const [s,h,R]=q.oeil,o=this.a(s),cw=Math.sqrt(1-h*h),n=v3.norm(v3.add(v3.mul(o.r,g.sd*cw/Math.max(.3,o.w/o.d)),v3.mul(o.u,h*.75))),e1=v3.norm(v3.cross(n,o.u)),e2=v3.cross(e1,n),gd=g.dyn,RR=R*L;
      for(let j=0;j<7;j++)for(let i=0;i<17;i++){const a=i/16*TAU,ph=j/6*PI/2,K=(j*17+i)*7,x=Math.sin(ph)*Math.cos(a)*RR,y=Math.sin(ph)*Math.sin(a)*RR,z=(Math.cos(ph)*.55-.16)*RR;
        for(let c=0;c<3;c++)gd[K+c]=o.c[c]+o.r[c]*g.sd*cw*o.w+o.u[c]*h*o.d+e1[c]*x+e2[c]*y+n[c]*z;gd[K+6]=0;}
      g.normals();}
    for(const g of this.visc){const v=g.def,o=this.a(v.s),gd=g.dyn;for(let j=0;j<9;j++)for(let i=0;i<13;i++){const a=i/12*TAU,ph=j/8*PI,K=(j*13+i)*7;
      for(let c=0;c<3;c++)gd[K+c]=o.c[c]+f[c]*Math.cos(ph)*v.lo*L+o.r[c]*Math.sin(ph)*Math.cos(a)*o.w*.62+o.u[c]*(Math.sin(ph)*Math.sin(a)*v.ha*L+v.h*o.v);gd[K+6]=0;}g.normals();}
    if(this.fils){const B=this.BP;q.fils.forEach((b,k)=>{const o=this.a(b.s),ca=Math.cos(b.a),sa=Math.sin(b.a),hb=sa>0?o.d:o.v;
      for(let m=0;m<7;m++){const z=m/6,l=z*b.len*L,K=(k*7+m)*3,fl=.12*b.len*L*z*z*Math.sin(t*2.6+k*1.7-z*2);
        for(let c=0;c<3;c++)B[K+c]=o.c[c]+o.r[c]*(ca*(o.w*.9+l*(b.av?.75:.3))+fl)+o.u[c]*(sa*(hb*.95+l*(b.av?.55:b.ar?.45:.9)*(1-.3*z)))+f[c]*(b.av?l*.7:-l*(b.ar?.85:.35));}
      this.fils.fill(k,B,k*7,cam.P,b.w*L,b.w*L*.3,0);});}
    for(const m of this.meshes)m.upload();
  }
}

// ── Vampyroteuthis infernalis, calmar vampire ──────────────────
// Manteau velours rouge sombre, deux nageoires en oreilles, une cape de huit bras reliés par une palmure. Touché, il retourne
// sa cape au-dessus de lui (« ananas ») et libère des pointes de ses bras un nuage de mucus bleu qui scintille longtemps.
class Vampyro extends Animal{
  constructor(){
    super();this.kind='vampyro';this.pickR=0.75;this.viewD=3.2;this.minD=1.1;this.maxD=11;this.hd=[1,0,0];this.stars=[];
    const col=[0.085,0.014,0.022];
    this.mantle=new Grid(17,12,true,false);for(let j=0;j<12;j++)for(let i=0;i<17;i++)this.mantle.st(i,j,i/16,j/11,col[0]*(0.9+0.2*j/11),col[1],col[2],0.96);
    this.mantle.commit();this.mantle.mat={gel:[1.2,0.35,0.3,0.35],pat:[0,0,0,0],emis:[0.3,0.7,1],opaque:true,two:false};
    this.fins=[0,1].map(()=>{const g=new Grid(6,5,false,false);for(let j=0;j<5;j++)for(let i=0;i<6;i++)g.st(i,j,i/5,j/4,0.2,0.035,0.05,0.85);g.commit();
      g.mat={gel:[1.6,0.7,0.3,0.5],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:true};return g;});
    const NA=this.NA=33;this.cape=new Grid(NA,10,true,false);
    for(let j=0;j<10;j++)for(let i=0;i<NA;i++){const v=j/9,arm=Math.pow(Math.abs(Math.cos(i/(NA-1)*TAU*4)),6);
      this.cape.st(i,j,i/(NA-1),v,0.1+0.06*arm,0.014,0.03,0.92-0.3*(1-arm)*v);}
    this.cape.commit();this.cape.mat={gel:[1.6,0.6,0.25,0.5],pat:[0,0,0,0],emis:[0.3,0.7,1],opaque:false,two:true};
    this.FP=f32(2*22*3);this.fil=new Ribbons([22,22]);for(let k=0;k<2;k++)for(let n=0;n<22;n++)this.fil.st(k,n,n/21,0.85,0.55,0.55,0.6-0.4*n/21);
    this.fil.commit();this.fil.mat={gel:[1.2,0.5,0.3,0.3],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
    this.meshes=[this.fil,this.cape,...this.fins,this.mantle];this.pine=0;this.pineT=0;this.flash=0;this.lid=rnd(0,TAU);
  }
  spawn(p,d){this.pos=p.slice();this.alive=true;this.lastP=null;this.hd=cap0(this,d);this.pine=0;this.pineT=0;
    for(let k=0;k<2;k++)for(let n=0;n<22;n++)for(let c=0;c<3;c++)this.FP[(k*22+n)*3+c]=p[c]-this.hd[c]*n*0.06;this.update(0.001);}
  stim(){
    if(this.pineT>0)return false;this.pineT=6;this.flash=1;ping(196,0.04);
    // nuage de mucus lumineux : des milliers de particules bleues qui scintillent plusieurs minutes (ici une vingtaine de secondes)
    for(const tp of this.tips||[])for(let i=0;i<9;i++)glow({x:tp[0]+rnd(-.06,.06),y:tp[1]+rnd(-.06,.06),z:tp[2]+rnd(-.06,.06),vx:rnd(-.08,.08),vy:rnd(-.05,.07),vz:rnd(-.08,.08),
      life:rnd(10,24),s:rnd(.008,.02),r:.25,g:.62,b:1,k:1,a:rnd(.45,1),ph:rnd(0,TAU),tw:rnd(1.2,3.5)});
    return true;
  }
  update(dt){
    this.t+=dt;const P=this.pos,t=this.t;cap(this,dt,0.9);this.pineT=Math.max(0,this.pineT-dt);this.flash*=Math.exp(-dt*0.6);
    this.pine=ease(this.pine,this.pineT>0.8?1:0,this.pineT>0.8?2.2:0.7,dt);
    const F=frame3(this.hd),f=F.f,r=F.r,u=F.u;
    // le manteau en avant, la cape traîne derrière ; une nage lente aux nageoires
    const md=this.mantle.dyn,ML=0.7;
    for(let j=0;j<12;j++){const v=j/11,R=0.2*Math.pow(Math.sin(PI*Math.min(1,0.06+v*0.94)),0.7)*(v>0.75?1+0.25*(v-0.75)/0.25:1),z=ML*(0.5-v);
      for(let i=0;i<17;i++){const a=i/16*TAU,o=(j*17+i)*7;for(let c=0;c<3;c++)md[o+c]=P[c]+f[c]*z+r[c]*Math.cos(a)*R+u[c]*Math.sin(a)*R*0.92;md[o+6]=0;}}
    this.mantle.normals();
    const fl=0.6*Math.sin(t*2.4)*(1-0.7*this.pine);
    this.fins.forEach((g,k)=>{const sd=k?1:-1,gd=g.dyn;for(let j=0;j<5;j++)for(let i=0;i<6;i++){const a=i/5,b=j/4,o=(j*6+i)*7,
      base=v3.add(P,v3.add(v3.mul(f,ML*(0.32-0.2*b)),v3.mul(r,sd*0.17))),ang=fl*a,w=0.3*a*Math.sin(PI*(0.15+0.85*b));
      for(let c=0;c<3;c++)gd[o+c]=base[c]+r[c]*sd*w*Math.cos(ang)+u[c]*w*Math.sin(ang);gd[o+6]=0;}g.normals();});
    // cape : huit bras et leur palmure ; ouverture en cloche, ondulation, puis retournement en ananas
    const cd=this.cape.dyn,NA=this.NA,LA=0.85,head=v3.sub(P,v3.mul(f,ML*0.42));this.tips=[];
    const open=0.85+0.3*Math.sin(t*1.1),phi0=open*(1-this.pine)+2.75*this.pine;
    for(let j=0;j<10;j++){const s=j/9;
      for(let i=0;i<NA;i++){const q=i/(NA-1)*TAU,arm=Math.pow(Math.abs(Math.cos(q*4)),2),reach=s*LA*(0.72+0.28*arm),curl=0.5*s*s*(1-this.pine)+0.4*s*this.pine,phi=phi0+curl+0.08*Math.sin(t*1.7+q*2+s*3);
        const rx=Math.cos(q),ry=Math.sin(q),o=(j*NA+i)*7,rad=Math.sin(phi)*reach,ax=-Math.cos(phi)*reach;
        for(let c=0;c<3;c++)cd[o+c]=head[c]+f[c]*ax+(r[c]*rx+u[c]*ry)*(0.1*(1-s)+rad);cd[o+6]=0.04;
        if(j===9&&i%4===0&&i<NA-1)this.tips.push([cd[o],cd[o+1],cd[o+2]]);}}
    this.cape.normals();
    // filaments rétractiles
    for(let k=0;k<2;k++){const sd=k?1:-1,a=v3.add(head,v3.mul(r,sd*0.06));chainStep(this.FP,k*22,22,0.07,1.6,0.05,0.6,time*0.7+k*2,-f[0]+r[0]*sd*0.4,-f[1]-0.1,-f[2]+r[2]*sd*0.4,a[0],a[1],a[2],dt);
      this.fil.fill(k,this.FP,k*22,cam.P,0.004,0.0015,0);}
    // lumière : photophores des nageoires (paupières), pointes des bras
    const S=this.stars;S.length=0;const lidO=0.5+0.5*Math.sin(t*0.6+this.lid),blink=Math.pow(lidO,3);
    for(const sd of [1,-1]){const c=v3.add(P,v3.add(v3.mul(f,ML*0.12),v3.mul(r,sd*0.15)));S.push([c[0],c[1],c[2],0.3,0.72,1,0.25+0.7*blink+this.flash,0.03]);}
    for(const tp of this.tips)S.push([tp[0],tp[1],tp[2],0.25,0.65,1,0.15+1.4*this.flash+0.2*Math.pow(0.5+0.5*Math.sin(t*2+tp[0]*9),6),0.022]);
    // yeux : très grands, ils renvoient la lumière des phares
    for(const sd of [1,-1]){const c=v3.add(P,v3.add(v3.mul(f,-ML*0.36),v3.add(v3.mul(r,sd*0.18),v3.mul(u,0.06))));S.push([c[0],c[1],c[2],-1,0,0,1,0.07]);
      const L=litBy(c);S.push([c[0]+u[0]*.015,c[1]+u[1]*.015,c[2]+u[2]*.015,0.45,0.7,1,0.08+L*2,0.022]);}
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    const e=0.2+1.2*this.flash;if(this.tips[0])this.setBio(0,this.tips[0][0],this.tips[0][1],this.tips[0][2],6,0.25*e,0.6*e,e);
    this.setBio(1,P[0],P[1],P[2],8,0.1*blink,0.25*blink,0.4*blink);this.glow=0.3*blink+this.flash;this.flashT=this.flash>0.5?1:0;
    for(const m of this.meshes)m.upload();
  }
}

// ── Tomopteris, ver nageur à lumière jaune ─────────────────────
class Tomopteris extends Animal{
  constructor(){
    super();this.kind='tomopteris';this.pickR=0.55;this.viewD=2.4;this.minD=0.9;this.maxD=9;this.hd=[1,0,0];this.stars=[];
    const NP=this.NP=18;this.body=new Grid(9,30,true,false);
    for(let j=0;j<30;j++)for(let i=0;i<9;i++)this.body.st(i,j,i/8,j/29,0.8,0.86,0.95,0.16+0.08*Math.sin(PI*j/29));
    this.body.commit();this.body.mat={gel:[2.4,1.3,0.2,0.9],pat:[0,0,0,0],emis:[1,0.8,0.2],opaque:false,two:true};
    this.para=new Ribbons(new Array(2*NP).fill(5));this.PP=f32(2*NP*5*3);
    for(let k=0;k<2*NP;k++)for(let n=0;n<5;n++)this.para.st(k,n,n/4,0.88,0.9,0.95,0.22+0.25*n/4);
    this.para.commit();this.para.mat={gel:[2,1.1,0.2,0.8],pat:[0,0,0,0],emis:[1,0.8,0.2],opaque:false,two:false};this.pE=f32(5);
    this.CP=f32(2*26*3);this.cir=new Ribbons([26,26]);for(let k=0;k<2;k++)for(let n=0;n<26;n++)this.cir.st(k,n,n/25,0.9,0.92,0.96,0.45-0.3*n/25);
    this.cir.commit();this.cir.mat={gel:[1.2,0.6,0.3,0.4],pat:[0,0,0,0],emis:[1,0.8,0.2],opaque:false,two:false};
    this.SP=f32(30*3);this.meshes=[this.cir,this.para,this.body];this.wave=99;this.ph=rnd(0,TAU);
  }
  spawn(p,d){this.pos=p.slice();this.alive=true;this.lastP=null;this.hd=cap0(this,d);
    for(let k=0;k<2;k++)for(let n=0;n<26;n++)for(let c=0;c<3;c++)this.CP[(k*26+n)*3+c]=p[c]-this.hd[c]*n*0.05;this.wave=99;this.update(0.001);}
  stim(){if(this.wave<2.5)return false;this.wave=0;ping(523,0.03);return true;}
  update(dt){
    this.t+=dt;const P=this.pos,t=this.t;cap(this,dt,1.2);this.wave+=dt;this.ph+=dt*5.5;
    const F=frame3(this.hd),f=F.f,r=F.r,u=F.u,S=this.SP,L=0.8;
    for(let j=0;j<30;j++){const s=j/29,lat=0.035*Math.sin(TAU*1.2*s-this.ph*0.5)*(0.3+s);for(let c=0;c<3;c++)S[j*3+c]=P[c]+f[c]*L*(0.4-s)+r[c]*lat;}
    const d=this.body.dyn;
    for(let j=0;j<30;j++){const s=j/29,R=0.028*Math.pow(Math.sin(PI*Math.min(1,0.04+s*0.96)),0.6)*(1-0.6*s)+0.004;
      for(let i=0;i<9;i++){const a=i/8*TAU,o=(j*9+i)*7;for(let c=0;c<3;c++)d[o+c]=S[j*3+c]+r[c]*Math.cos(a)*R*1.3+u[c]*Math.sin(a)*R;d[o+6]=0.01;}}
    this.body.normals();
    // palettes : rame métachronale de part et d'autre ; la lumière jaune naît au bout
    const PP=this.PP,St=this.stars;St.length=0;let fx=0,fy=0,fz=0,tot=0;
    for(let k=0;k<this.NP;k++){const s=0.1+0.75*k/(this.NP-1),j=Math.round(s*29),row=Math.sin(this.ph-k*0.55),len=0.12*(1-0.45*s)+0.03;
      const w=this.wave<3?Math.exp(-Math.pow((s-this.wave*0.6)/0.08,2))*(1-this.wave/3):0,e=0.06*Math.pow(0.5+0.5*Math.sin(t*1.6+k),6)+1.6*w;
      for(const sd of [1,-1]){const kk=k*2+(sd>0?0:1);
        for(let n=0;n<5;n++){const l=len*n/4,o=(kk*5+n)*3;for(let c=0;c<3;c++)PP[o+c]=S[j*3+c]+r[c]*sd*l*Math.cos(row*0.5)+f[c]*l*Math.sin(row*0.5)*0.8+u[c]*0.01*Math.sin(n+t);}
        for(let n=0;n<5;n++)this.pE[n]=0.02+0.35*e*(n/4)*(n/4);
        this.para.fill(kk,PP,kk*5,cam.P,0.004,0.016,0,this.pE);
        const o=(kk*5+4)*3;St.push([PP[o],PP[o+1],PP[o+2],1,0.82,0.22,e,0.016+0.012*w]);if(w>0.3){fx=PP[o];fy=PP[o+1];fz=PP[o+2];}tot+=e;
        if(w>0.5&&Math.random()<dt*3)glow({x:PP[o],y:PP[o+1],z:PP[o+2],vx:rnd(-.03,.03),vy:rnd(-.03,.03),vz:rnd(-.03,.03),life:rnd(2,4.5),s:rnd(.01,.018),r:1,g:.8,b:.22,k:0,a:.9});}}
    for(let k=0;k<2;k++){const sd=k?1:-1,a=[S[3],S[4],S[5]];chainStep(this.CP,k*26,26,0.055,1.4,0.04,0.5,time*0.8+k*1.5,-f[0]+r[0]*sd*0.9,-f[1]+0.05,-f[2]+r[2]*sd*0.9,a[0],a[1],a[2],dt);
      this.cir.fill(k,this.CP,k*26,cam.P,0.003,0.001,0);}
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    if(this.wave<3){const e=1.5*(1-this.wave/3);this.setBio(0,fx||P[0],fy||P[1],fz||P[2],7,e,0.8*e,0.2*e);}
    this.glow=Math.min(1,tot*0.05);this.flashT=this.wave<2?1:0;
    for(const m of this.meshes)m.upload();
  }
}

// ── Enypniastes eximia, holothurie nageuse ─────────────────────
class Enypniastes extends Animal{
  constructor(){
    super();this.kind='enypniastes';this.pickR=0.7;this.viewD=3;this.minD=1.1;this.maxD=11;this.hd=[1,0,0];this.stars=[];
    this.body=new Grid(17,16,true,false);for(let j=0;j<16;j++)for(let i=0;i<17;i++){const a=i/16*TAU,top=Math.max(0,Math.sin(a));
      this.body.st(i,j,i/16,j/15,0.9,0.36+0.12*top,0.42+0.1*top,0.34+0.12*(1-top));}
    this.body.commit();this.body.mat={gel:[2.2,1.25,0.25,0.75],pat:[0,0,0,0],emis:[0.12,0.6,1],opaque:false,two:true};
    this.veil=new Grid(17,5,true,false);for(let j=0;j<5;j++)for(let i=0;i<17;i++)this.veil.st(i,j,i/16,j/4,0.95,0.45,0.5,0.32-0.12*j/4);
    this.veil.commit();this.veil.mat={gel:[2.4,1.3,0.2,0.6],pat:[0,0,0,0],emis:[0.3,0.85,1],opaque:false,two:true};
    this.brim=new Grid(13,4,true,false);for(let j=0;j<4;j++)for(let i=0;i<13;i++)this.brim.st(i,j,i/12,j/3,0.95,0.45,0.5,0.3-0.1*j/3);
    this.brim.commit();this.brim.mat={gel:[2.4,1.3,0.2,0.6],pat:[0,0,0,0],emis:[0.3,0.85,1],opaque:false,two:true};
    this.gut=new Ribbons([44]);this.GP=f32(44*3);for(let n=0;n<44;n++)this.gut.st(0,n,n/43,0.32,0.14,0.08,0.85);this.gut.commit();
    this.gut.mat={gel:[1.3,0.4,0.3,0.3],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
    this.ten=new Ribbons(new Array(14).fill(5));this.TP=f32(14*5*3);for(let k=0;k<14;k++)for(let n=0;n<5;n++)this.ten.st(k,n,n/4,0.98,0.6,0.62,0.6);
    this.ten.commit();this.ten.mat={gel:[1.3,0.6,0.3,0.4],pat:[0,0,0,0],emis:[0.3,0.85,1],opaque:false,two:false};
    this.meshes=[this.gut,this.ten,this.brim,this.veil,this.body];this.flash=0;this.ph=rnd(0,TAU);
  }
  spawn(p,d){this.pos=p.slice();this.alive=true;this.lastP=null;this.hd=cap0(this,d);this.flash=0;this.update(0.001);}
  stim(){if(this.flash>0.4)return false;this.flash=1;ping(262,0.03);
    // il abandonne des lambeaux de peau lumineuse, qui continuent de briller en dérivant
    const P=this.pos;for(let i=0;i<26;i++)glow({x:P[0]+rnd(-.3,.3),y:P[1]+rnd(-.12,.15),z:P[2]+rnd(-.3,.3),vx:rnd(-.04,.04),vy:rnd(-.02,.04),vz:rnd(-.04,.04),life:rnd(7,15),s:rnd(.025,.055),r:.3,g:.85,b:1,k:2,a:rnd(.4,.9)});
    return true;}
  update(dt){
    this.t+=dt;const P=this.pos,t=this.t;cap(this,dt,0.7);this.flash*=Math.exp(-dt*0.35);this.ph+=dt*1.3;
    const F=frame3(this.hd),f=F.f,r=F.r,u=F.u,L=0.95,d=this.body.dyn,bend=0.12*Math.sin(this.ph);
    const C=[];for(let j=0;j<16;j++){const s=j/15,y=bend*Math.pow(s-0.4,2)*2;C.push(v3.add(P,v3.add(v3.mul(f,L*(0.45-s)),v3.mul(u,y))));}
    for(let j=0;j<16;j++){const s=j/15,R=0.2*Math.pow(Math.sin(PI*Math.min(1,0.05+s*0.95)),0.65)*(1-0.25*s);
      for(let i=0;i<17;i++){const a=i/16*TAU,o=(j*17+i)*7,ca=Math.cos(a),sa=Math.sin(a),patch=Math.pow(0.5+0.5*Math.sin(a*3+s*11+t*2),4);
        for(let c=0;c<3;c++)d[o+c]=C[j][c]+r[c]*ca*R*0.85+u[c]*sa*R*(sa>0?1.15:0.75);d[o+6]=0.02+this.flash*(0.08+0.55*patch);}}
    this.body.normals();
    // voile frontal et bord postérieur : ils battent lentement
    const flap=0.45*Math.sin(this.ph*1.7);
    const coll=(g,nu,j0,R0,ext,amp)=>{const gd=g.dyn,c0=C[j0];for(let j=0;j<4+(nu===17?1:0);j++){const w=j/(nu===17?4:3);for(let i=0;i<nu;i++){const a=i/(nu-1)*TAU,o=(j*nu+i)*7,up=Math.max(0,Math.sin(a)*0.6+0.5);
      const rr=R0+ext*w*up,lift=amp*w*up;for(let c=0;c<3;c++)gd[o+c]=c0[c]+(r[c]*Math.cos(a)+u[c]*Math.sin(a))*rr+f[c]*lift;gd[o+6]=0.02+this.flash*0.25;}}g.normals();};
    coll(this.veil,17,2,0.17,0.32,0.2*flap+0.1);coll(this.brim,13,14,0.08,0.2,-0.12*flap-0.05);
    // intestin plein de sédiment, visible au travers
    for(let n=0;n<44;n++){const s=0.1+0.8*n/43,j=Math.min(15,Math.round(s*15)),a=n*0.9;for(let c=0;c<3;c++)this.GP[n*3+c]=C[j][c]+r[c]*0.06*Math.cos(a)+u[c]*(0.05*Math.sin(a)-0.02);}
    this.gut.fill(0,this.GP,0,cam.P,0.014,0.012,0);
    for(let k=0;k<14;k++){const a=k/14*TAU;for(let n=0;n<5;n++){const o=(k*5+n)*3,l=0.02*n;for(let c=0;c<3;c++)this.TP[o+c]=C[1][c]+f[c]*(0.05+l*0.5)+(r[c]*Math.cos(a)+u[c]*Math.sin(a))*(0.07+l)-u[c]*0.1;}
      this.ten.fill(k,this.TP,k*5,cam.P,0.008,0.004,0);}
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    if(this.flash>0.03){const e=1.4*this.flash;this.setBio(0,P[0],P[1],P[2],4,0.3*e,0.85*e,e);}
    this.glow=this.flash;this.flashT=this.flash>0.5?1:0;this.stars.length=0;
    for(const m of this.meshes)m.upload();
  }
}

// ── Hirondellea gigas, amphipodes des fosses : un essaim que les phares font scintiller ─────────
class Amphipodes extends Animal{
  constructor(){
    super();this.kind='amphipodes';this.pickR=0.9;this.viewD=2.6;this.minD=0.8;this.maxD=9;this.stars=[];const n=this.n=34;
    this.bod=new Ribbons(new Array(n).fill(6));this.BP=f32(n*6*3);
    for(let k=0;k<n;k++)for(let m=0;m<6;m++)this.bod.st(k,m,m/5,0.98,0.84,0.66,0.62);
    this.bod.commit();this.bod.mat={gel:[1.8,1.0,0.3,0.95],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};this.meshes=[this.bod];
    this.u=Array.from({length:n},(_,i)=>({p:[rnd(-.5,.5),rnd(-.3,.3),rnd(-.5,.5)],v:[0,0,0],h:[1,0,0],ph:rnd(0,TAU),dash:0,s:rnd(.7,1.2)}));this.w=f32(6);
  }
  spawn(p){this.pos=p.slice();this.alive=true;this.update(0.001);}
  stim(){for(const b of this.u){b.dash=rnd(0.3,0.9);b.v=[rnd(-1,1),rnd(-.5,.8),rnd(-1,1)];}ping(880,0.015);return true;}
  update(dt){
    this.t+=dt;const P=this.pos,t=this.t,S=this.stars;S.length=0;let tot=0;
    for(let k=0;k<this.n;k++){const b=this.u[k];b.dash=Math.max(0,b.dash-dt);
      if(Math.random()<dt*0.5)b.dash=rnd(0.15,0.45),b.v=v3.add(b.v,[rnd(-.6,.6),rnd(-.3,.4),rnd(-.6,.6)]);
      for(let c=0;c<3;c++){b.v[c]+=dt*(-b.p[c]*0.9+0.25*Math.sin(t*0.7+k+c*2))-b.v[c]*dt*(b.dash>0?0.5:2.2);b.p[c]+=b.v[c]*dt*(b.dash>0?2.2:0.6);}
      const vl=v3.len(b.v);if(vl>0.05)b.h=v3.norm(v3.lerp(b.h,v3.mul(b.v,1/vl),1-Math.exp(-6*dt)));
      const F=frame3(b.h),c0=v3.add(P,b.p),L=0.05*b.s,curl=0.35+0.15*Math.sin(t*9+b.ph);
      for(let m=0;m<6;m++){const s=m/5,a=(s-0.5)*curl*2,o=(k*6+m)*3;for(let c=0;c<3;c++)this.BP[o+c]=c0[c]+F.f[c]*L*(0.5-s)*Math.cos(a)*1.4-F.u[c]*L*Math.sin(a)*0.5;}
      for(let m=0;m<6;m++)this.w[m]=0;
      this.bod.fill(k,this.BP,k*6,cam.P,0.012*b.s,0.004*b.s,0);
      const Lt=litBy(c0);if(Lt>0.02){const g=v3.add(c0,v3.mul(F.u,0.012));S.push([g[0],g[1],g[2],1,0.92,0.78,Lt*(0.6+1.2*Math.pow(0.5+0.5*Math.sin(t*7+b.ph),8)),0.012]);tot+=Lt;}
    }
    this.glow=0;for(const m of this.meshes)m.upload();
  }
}
