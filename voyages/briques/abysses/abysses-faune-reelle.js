// Abysses — faune réelle : Animal (classe de base), pulse, Atolla wyvillei (modèle dédié), Beroe abyssicola (modèle dédié, variante rouge),
// générateur paramétrique de méduses Gel et sa réserve (gelPool, getGel).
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
class Atolla extends Animal{
  constructor(){
    super();this.kind='atolla';this.name='Atolla wyvillei';this.pickR=1.0;this.viewD=3.3;this.minD=1.45;this.maxD=11;this.reach=0.9;this.active=true;
    const R=this.R=0.8,NU=this.NU=176,NI=this.NI=88,NV=this.NV=29,NT=this.NT=22;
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
      sto.st(i,j,i/20,j/8,0.24,0.014,0.022,0.96);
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
    this.tK=[];this.tOff=[];this.tSeg=[];let tn=0;
    for(let k=0;k<NT;k++){const K=k===0?36:12;this.tK.push(K);this.tOff.push(tn);this.tSeg.push(k===0?0.15:0.105*rnd(0.9,1.12));tn+=K;}
    this.tp=f32(tn*3);this.tv=f32(tn*3);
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
      for(let n=0;n<this.tK[k];n++){const i=(this.tOff[k]+n)*3,s=this.tSeg[k]*n,ro=0.62*R+(lg?0.08*s:0.8*s),up=lg?-s:0.45*s;
        for(let c=0;c<3;c++)TP[i+c]=TV[i+c]=p[c]+(this.bx[c]*ct+this.by[c]*st)*ro+this.ax[c]*up;}}
    this.update(0.001);
  }
  // Alarme lumineuse : 2 ou 3 fronts d'onde bleus tournent autour de la couronne (~1 tour/s), plus lents et plus faibles si on insiste
  flash(){
    if(!this.alive||this.refr>0)return false;
    const dn=Math.random()<0.5?1:-1,n=Math.random()<0.5?2:3,a=rnd(0,TAU),c=this.charge,sp=rnd(5.6,7.2)*(0.4+0.6*c);
    for(let k=0;k<n;k++)this.fronts.push({a:a+k*TAU/n+rnd(-0.3,0.3),w:dn*sp*rnd(0.93,1.07),dir:dn,t:0,dur:rnd(5.5,8)*(0.5+0.5*c),g:0.45+0.55*c});
    this.refr=4;this.charge*=0.7;this.hurry=4;ping(dn>0?277:247,0.035);return true;
  }
  stim(){return this.flash();}
  update(dt){
    this.t+=dt;const R=this.R,NV=this.NV,NU=this.NU,NI=this.NI,P=this.pos;
    this.refr=Math.max(0,this.refr-dt);this.charge=Math.min(1,this.charge+dt/70);
    // — Nage : la pulsation pousse, puis le corps glisse et ralentit jusqu'à la suivante —
    if(this.ph>=this.cyc){if(this.active){this.ph=0;this.T=this.hurry>0?(this.hurry--,rnd(1.4,1.7)):rnd(1.9,2.7);this.cyc=1.12+(Math.random()<0.18&&!this.hurry?rnd(0.5,1.3):rnd(0,0.35));}}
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
    for(let j=0;j<=11;j++){const q=j/11*PI/2;rr[j]=Math.max(0.004,Rc*Math.sin(q));hh[j]=Hc*Math.pow(Math.max(0,Math.cos(q)),0.8);}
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
      const K=this.tK[k],off=this.tOff[k],seg=this.tSeg[k],lg=k===0,col=k*8,o=(17*W+col)*7;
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

class Gel extends Animal{
  constructor(sp){
    super();this.sp=sp;this.kind='gel';this.name=sp.latin;this.fr=sp.fr;
    const NU=this.NU=(sp.lobes>=32?96:80),NV=this.NV=26;
    // échelle d'observation : les petites espèces sont agrandies pour rester lisibles au hublot
    this.W=Math.max(0.42,sp.size*0.5);this.H=this.W*sp.hf;this.pickR=Math.max(0.32,this.W*1.35);
    this.viewD=Math.max(2.8,this.W*4.2);this.minD=Math.max(1.2,this.W*2.1);this.maxD=Math.max(12,this.W*10);
    // cloche : surface ouverte à deux faces, opaque seulement dans la lumière rasante
    this.bell=new Grid(NU+1,NV,true,true);
    for(let j=0;j<NV;j++){
      const v=j/(NV-1),lum=0.86+0.28*Math.sin(v*5.3+sp.lobes);
      for(let i=0;i<=NU;i++){
        const a=i/NU*TAU,edge=v*v;
        this.bell.st(i,j,i/NU,v,clamp(sp.color[0]*lum,0,1),clamp(sp.color[1]*lum,0,1),clamp(sp.color[2]*lum,0,1),0.135+0.22*edge);
      }
    }
    this.bell.commit();
    this.bell.mat={gel:[sp.shape==='bag'?3.0:2.0,1.15,0.14,0.55],pat:[sp.pat,sp.patA,sp.mode==='rim'?0.82:0.55,0],emis:[sp.glow[0]*1.15,sp.glow[1]*1.15,sp.glow[2]*1.15],opaque:false,two:true};
    // bras oraux : quatre rubans traînants
    this.AP=f32(4*17*3);this.armTip=f32(4*17);this.arm=new Ribbons([17,17,17,17]);
    for(let k=0;k<4;k++)for(let n=0;n<17;n++){
      const s=n/16;this.arm.st(k,n,s,sp.color[0]*1.05,sp.color[1]*1.02,sp.color[2]*1.02,sp.id==='stygiomedusa'?0.74-0.32*s:0.42-0.25*s);
    }
    this.arm.commit();this.arm.mat={gel:[2.0,0.9,0.16,0.25],pat:[11,sp.id==='deepstaria'?26:18,0,0],emis:[sp.glow[0],sp.glow[1],sp.glow[2]],opaque:false,two:false};
    // tentacules marginaux
    this.NT=sp.tent|0;this.KT=this.NT?40:0;this.TP=f32(Math.max(1,this.NT*40)*3);this.tipE=f32(40);
    this.tent=null;
    if(this.NT){
      this.tent=new Ribbons(new Array(this.NT).fill(40));
      const tw=Math.max(0.004,sp.tentW);
      for(let k=0;k<this.NT;k++)for(let n=0;n<40;n++)this.tent.st(k,n,n/39,sp.color[0]*1.1,sp.color[1]*1.08,sp.color[2]*1.08,0.58-0.32*n/39);
      this.tent.commit();this.tent.mat={gel:[1.4,0.55,0.2,0.15],pat:[0,0,0,0],emis:[sp.glow[0],sp.glow[1],sp.glow[2]],opaque:false,two:false};
    }
    this.meshes=[this.arm,this.bell];if(this.tent)this.meshes.push(this.tent);
    this.ph=rnd(0,0.6);this.cPrev=0;this.glow=0;this.flashT=0;this.refr=0;this.speed=0;
  }
  prof(v,o){
    const sp=this.sp,W=this.W,H=this.H,s=Math.sin(v*PI/2),c=Math.cos(v*PI/2);let r,h;
    if(sp.shape==='flat'){r=W*Math.pow(s,0.5);h=H*Math.pow(c,2.2);}
    else if(sp.shape==='helmet'){r=W*Math.pow(s,0.55);h=H*Math.pow(c,0.9)-H*0.10*Math.exp(-Math.pow((v-0.72)/0.08,2));}
    else if(sp.shape==='globe'){r=W*Math.pow(s,0.7);h=H*Math.pow(1-v,1.6);}
    else if(sp.shape==='bag'){r=W*(0.35+0.65*Math.pow(v,0.45));h=H*Math.pow(1-v,1.7);}
    else if(sp.shape==='bigred'){r=W*Math.pow(s,0.65);h=H*Math.pow(c,1.0);}
    else if(sp.shape==='orb'){r=W*Math.sin(v*PI*0.5);h=H*Math.cos(v*PI*0.5);}
    else if(sp.shape==='sail'){r=W*(0.16+0.84*Math.pow(s,0.72));h=H*(1-v)*(0.7+0.3*Math.cos(v*PI));}
    else if(sp.shape==='star'){r=W*Math.pow(s,0.66);h=H*Math.pow(c,0.9);}
    else{r=W*Math.pow(s,0.8);h=H*Math.pow(c,1.2);}
    o[0]=r*(1+0.035*Math.sin(v*6.0+sp.lobes)*v);o[1]=h;o[2]=s;
  }
  spawn(p,d){
    this.pos=p.slice();this.orient(d);this.alive=true;this.leaving=false;this.wander=false;this.path=[];
    this.speed=0.15;this.ph=rnd(0,0.5);this.flashT=0;this.refr=0;this.glow=0;this.cPrev=0;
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
    this.update(0.001);
  }
  // Effleurement : la réponse varie avec l'espèce, et s'épuise
  stim(){
    if(!this.alive||this.refr>0)return false;
    const sp=this.sp;this.refr=5;this.flashT=3.4;ping(280,0.03);
    if(sp.mode==='mucus'){
      for(let i=0;i<22;i++){const a=rnd(0,TAU),r=this.W*rnd(0.4,1.2),h=this.H*rnd(-0.2,0.5),c=sp.glow;
        glow({x:this.pos[0]+(this.bx[0]*Math.cos(a)+this.by[0]*Math.sin(a))*r+this.ax[0]*h,
              y:this.pos[1]+(this.bx[1]*Math.cos(a)+this.by[1]*Math.sin(a))*r+this.ax[1]*h,
              z:this.pos[2]+(this.bx[2]*Math.cos(a)+this.by[2]*Math.sin(a))*r+this.ax[2]*h,
              vx:rnd(-.05,.05),vy:rnd(-.04,.04),vz:rnd(-.05,.05),life:rnd(9,22),s:rnd(0.012,0.03),r:c[0],g:c[1],b:c[2],k:1,a:rnd(0.4,0.9),ph:rnd(0,TAU),tw:rnd(0.6,2.4)});}
    }
    return true;
  }
  update(dt){
    this.t+=dt;const sp=this.sp,P=this.pos,t=this.t,NU=this.NU,NV=this.NV;
    this.refr=Math.max(0,this.refr-dt);this.flashT=Math.max(0,this.flashT-dt);
    // — Pouls : contraction vive, réouverture lente, glisse entre deux battements —
    this.ph+=dt*sp.rate;if(this.ph>1.45)this.ph-=1.45;
    const c=pulse(this.ph),dC=c-this.cPrev;this.cPrev=c;
    this.speed+=dC*sp.push;this.speed*=Math.exp(-sp.drag*dt);if(this.speed<0)this.speed=0;
    this.steer(sp.turn*dt);this.roll(0.012*Math.sin(this.t*0.27)*dt);
    flow(P[0],P[1],P[2],time,FL);if(!this.track)for(let k=0;k<3;k++)P[k]+=(this.ax[k]*this.speed+FL[k]*0.5)*dt;
    const a=this.ax,b=this.bx,cc=this.by;
    // — Lumière : elle émane de zones précises selon l'espèce —
    const mode=sp.mode;
    const emits=mode!=='none'&&mode!=='iridescent';
    const A=emits?(this.flashT>0?(0.45+0.55*Math.pow(0.5+0.5*Math.sin(this.flashT*8.0),2.0)):(sp.baseGlow+Math.max(c,0)*0.22)):0;
    this.glow=A;
    const d=this.bell.dyn,PS=[0,0,0];
    const marginR=this.W*(1-0.15*c),marginH=0;
    for(let j=0;j<NV;j++){
      const v=j/(NV-1);this.prof(v,PS);
      const flare=v*v*v*v*0.06*this.W*c;
      const r=PS[0]*(1-0.15*c)+0.012*this.W*Math.sin(v*11+t*0.8),h=PS[1]*(1+0.10*c)+flare;
      const e=(mode==='none'||mode==='iridescent'?0:(mode==='rim'?(v>0.72?1.7:0.05):(mode==='canals'?1.0:(mode==='tentacles'?0.05:(mode==='mucus'?0.16:0.35)))))*(0.18+0.82*A);
      for(let i=0;i<=NU;i++){
        const th=i/NU*TAU,ct=Math.cos(th),st=Math.sin(th),o=(j*(NU+1)+i)*7;
        const petals=(sp.shape==='star'||sp.shape==='flower'||sp.shape==='crown')?1+0.13*Math.pow(v,3)*Math.cos(sp.lobes*th+t*0.08):1;
        const edge=Math.pow(v,4),phase=th*sp.lobes;
        const rr=r*petals*(1+0.039*edge*Math.sin(phase+t*.5)+.011*v*Math.sin(th*3+t*.72));
        const H2=h+this.W*edge*(.037*Math.sin(phase+t*.54)+.041*Math.sin(3*th+t*.77)+.013*Math.sin(phase*2+t*.8));
        d[o]=P[0]+b[0]*rr*ct+cc[0]*rr*st+a[0]*H2;d[o+1]=P[1]+b[1]*rr*ct+cc[1]*rr*st+a[1]*H2;d[o+2]=P[2]+b[2]*rr*ct+cc[2]*rr*st+a[2]*H2;d[o+6]=e;
      }
    }
    this.bell.normals();
    const tip=0.02+1.1*A;
    for(let n=0;n<40;n++)this.tipE[n]=!emits?0:mode==='tentacles'?0.02+tip*(n/39)*(n/39):(mode==='rim'?0.02:0.05+0.15*A);
    let tipx=0,tipy=0,tipz=0;
    if(this.NT){
      const segT=Math.max(0.006,sp.tentLen*this.W/39);
      for(let k=0;k<this.NT;k++){
        const th=k/this.NT*TAU,rad=b[0]*Math.cos(th)+cc[0]*Math.sin(th),rady=b[1]*Math.cos(th)+cc[1]*Math.sin(th),radz=b[2]*Math.cos(th)+cc[2]*Math.sin(th);
        let bx=rad*0.45-a[0]*0.8,by=rady*0.45-a[1]*0.8-0.30,bz=radz*0.45-a[2]*0.8;
        const io=((NV-1)*(NU+1)+Math.round(k/this.NT*NU))*7,ax=d[io],ay=d[io+1],az=d[io+2];
        if(sp.id==='solmissus'){bx+=a[0]*1.3;by+=a[1]*1.3;bz+=a[2]*1.3;}
        chainStep(this.TP,k*40,40,segT*(.85+.22*Math.sin(17*k)),2.1,0.073+0.004*Math.sin(k*1.7),0.46,time*0.7+k*1.3,bx,by,bz,ax,ay,az,dt);
        const i=k*40*3+39*3;tipx+=this.TP[i]/this.NT;tipy+=this.TP[i+1]/this.NT;tipz+=this.TP[i+2]/this.NT;
        this.tent.fill(k,this.TP,k*40,cam.P,Math.max(.003,sp.tentW*.72),Math.max(.0014,sp.tentW*.22),0,this.tipE);
      }
    }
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
        const g=this.arm.dyn;
        for(let l=0;l<17;l++){
          let v=l/16,rad=k*PI/2+.64*sin(7.*v-t*.67+k),o=14*(k*17+l);
          for(let m=0;m<3;m++){
            let r=cos(rad)*b[m]+sin(rad)*cc[m],s1=sin(rad)*b[m]-cos(rad)*cc[m];
            let ctr=P[m]+this.W*(r*(.18+.51*v)+s1*.38*v*sin(9*v+t*.42)-a[m]*v*sp.armLen);
            let wide=aw*(.71-.24*v+.21*cos(v*19-t*.8))*s1;
            g[o+m]=ctr+wide;g[o+7+m]=ctr-wide;
          }
        }
      }
    }
    // — Halo et éclairage des tissus par la lumière produite —
    for(let i=0;i<4;i++)this.bioC[i*3]=this.bioC[i*3+1]=this.bioC[i*3+2]=0;
    if(A>0.04){
      const gl=sp.glow,e=1.1*A;
      this.setBio(0,P[0]+b[0]*this.W*0.7,P[1]+b[1]*this.W*0.7,P[2]+b[2]*this.W*0.7,3.2,gl[0]*e,gl[1]*e,gl[2]*e);
      this.setBio(1,P[0]-a[0]*this.H*0.3,P[1]-a[1]*this.H*0.3,P[2]-a[2]*this.H*0.3,2.4,gl[0]*e*0.7,gl[1]*e*0.7,gl[2]*e*0.7);
      if(this.NT)this.setBio(2,tipx,tipy,tipz,4,gl[0]*e,gl[1]*e,gl[2]*e);
      this.setBio(3,atx,aty,atz,3,gl[0]*e*0.5,gl[1]*e*0.5,gl[2]*e*0.5);
    }
    for(const m of this.meshes)m.upload();
  }
}
const gelPool={};
function getGel(sp){
  if(!gelPool[sp.id]){const a=new Gel(sp);gelPool[sp.id]=a;animals.push(a);a.alive=false;}
  return gelPool[sp.id];
}
